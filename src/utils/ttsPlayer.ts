export type TtsStatus = "idle" | "loading_model" | "synthesizing" | "playing" | "error";

export interface TtsSnapshot {
  activeId: string | null;
  status: TtsStatus;
  modelProgress: number | null;
  errorMessage: string | null;
}

type Listener = (snapshot: TtsSnapshot) => void;

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const DEFAULT_VOICE = "af_heart";
const MAX_CHUNK_CHARS = 220;
const MAX_CACHE_ENTRIES = 40;

export function sanitizeTextForSpeech(rawText: string): string {
  if (!rawText) return "";
  return rawText
    .replace(/https?:\/\/\S+?\.gif\b/gi, " shared animated graphic ")
    .replace(/https?:\/\/\S+/gi, " shared link ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitIntoSpeechChunks(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const cleaned = sanitizeTextForSpeech(text);
  if (!cleaned) return [];

  const sentenceCandidates = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushOversized = (segment: string) => {
    const words = segment.split(/\s+/);
    let line = "";
    for (const word of words) {
      if (!line) {
        line = word;
      } else if (line.length + 1 + word.length <= maxChars) {
        line = `${line} ${word}`;
      } else {
        chunks.push(line);
        line = word;
      }
    }
    if (line) chunks.push(line);
  };

  for (const sentence of sentenceCandidates) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      pushOversized(sentence);
      continue;
    }

    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

class KokoroTtsPlayer {
  private snapshot: TtsSnapshot = {
    activeId: null,
    status: "idle",
    modelProgress: null,
    errorMessage: null
  };

  private listeners = new Set<Listener>();
  private cache = new Map<string, Blob[]>();
  private worker: Worker | null = null;
  private fallbackTtsPromise: Promise<any> | null = null;

  private playbackToken = 0;
  private currentAudio: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private audioQueue: Blob[] = [];
  private isPlayingQueue = false;
  private synthesisDone = false;
  private activeCacheKey: string | null = null;
  private activeGeneratedBlobs: Blob[] = [];

  getSnapshot(): TtsSnapshot {
    return this.snapshot;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<TtsSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private cleanupAudioElement() {
    if (this.currentAudio) {
      this.currentAudio.onended = null;
      this.currentAudio.onerror = null;
      try {
        this.currentAudio.pause();
        this.currentAudio.src = "";
      } catch {
        // Ignore cleanup errors
      }
      this.currentAudio = null;
    }
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  stop() {
    this.playbackToken += 1;
    this.audioQueue = [];
    this.isPlayingQueue = false;
    this.synthesisDone = false;
    this.activeCacheKey = null;
    this.activeGeneratedBlobs = [];
    this.cleanupAudioElement();
    this.emit({
      activeId: null,
      status: "idle",
      modelProgress: null,
      errorMessage: null
    });
  }

  private setCache(key: string, blobs: Blob[]) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, blobs);
  }

  private async drainQueue(token: number) {
    if (this.isPlayingQueue) return;
    this.isPlayingQueue = true;

    try {
      while (token === this.playbackToken) {
        const nextBlob = this.audioQueue.shift();
        if (!nextBlob) {
          if (this.synthesisDone) {
            if (this.activeCacheKey && this.activeGeneratedBlobs.length > 0) {
              this.setCache(this.activeCacheKey, this.activeGeneratedBlobs);
            }
            if (token === this.playbackToken) {
              this.stop();
            }
            return;
          }
          // Wait briefly for the next synthesized chunk
          await new Promise((r) => setTimeout(r, 60));
          continue;
        }

        if (token !== this.playbackToken) return;

        this.emit({ status: "playing", modelProgress: null });

        await new Promise<void>((resolve, reject) => {
          this.cleanupAudioElement();
          const url = URL.createObjectURL(nextBlob);
          this.currentObjectUrl = url;
          const audio = new Audio(url);
          this.currentAudio = audio;

          audio.onended = () => {
            this.cleanupAudioElement();
            resolve();
          };
          audio.onerror = () => {
            this.cleanupAudioElement();
            reject(new Error("Audio playback failed in this browser."));
          };

          audio.play().catch((err) => {
            this.cleanupAudioElement();
            reject(err);
          });
        });
      }
    } catch (err: any) {
      if (token === this.playbackToken) {
        this.cleanupAudioElement();
        this.emit({
          status: "error",
          errorMessage: err?.message || "Unable to play speech audio."
        });
      }
    } finally {
      this.isPlayingQueue = false;
    }
  }

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof Worker === "undefined") return null;

    try {
      const worker = new Worker(new URL("../workers/kokoroTts.worker.ts", import.meta.url), {
        type: "module"
      });
      worker.addEventListener("message", (event: MessageEvent) => {
        const { type, requestId, status, progress, wavBuffer, error } = event.data || {};
        const currentTokenStr = String(this.playbackToken);
        if (requestId !== currentTokenStr) return;

        if (type === "status") {
          if (status === "loading_model" && this.snapshot.status !== "playing") {
            this.emit({ status: "loading_model" });
          } else if (status === "synthesizing" && this.snapshot.status !== "playing") {
            this.emit({ status: "synthesizing", modelProgress: null });
          }
        } else if (type === "model_progress" && typeof progress === "number") {
          if (this.snapshot.status === "loading_model") {
            this.emit({ modelProgress: Math.min(100, Math.max(0, progress)) });
          }
        } else if (type === "chunk" && wavBuffer instanceof ArrayBuffer) {
          const blob = new Blob([wavBuffer], { type: "audio/wav" });
          this.activeGeneratedBlobs.push(blob);
          this.audioQueue.push(blob);
          void this.drainQueue(this.playbackToken);
        } else if (type === "done") {
          this.synthesisDone = true;
          if (!this.isPlayingQueue && this.audioQueue.length === 0) {
            if (this.activeCacheKey && this.activeGeneratedBlobs.length > 0) {
              this.setCache(this.activeCacheKey, this.activeGeneratedBlobs);
            }
            this.stop();
          }
        } else if (type === "error") {
          this.emit({
            status: "error",
            modelProgress: null,
            errorMessage: error || "Kokoro voice synthesis failed."
          });
        }
      });

      worker.addEventListener("error", () => {
        this.worker = null;
      });

      this.worker = worker;
      return worker;
    } catch {
      return null;
    }
  }

  private async runOnMainThread(token: number, chunks: string[], voice: string) {
    try {
      this.emit({ status: "loading_model" });
      if (!this.fallbackTtsPromise) {
        const { KokoroTTS } = await import("kokoro-js");
        this.fallbackTtsPromise = KokoroTTS.from_pretrained(MODEL_ID, {
          dtype: "q8",
          device: "wasm",
          progress_callback: (info: any) => {
            if (token === this.playbackToken && info && typeof info.progress === "number") {
              this.emit({ modelProgress: Math.round(info.progress) });
            }
          }
        }).catch((err) => {
          this.fallbackTtsPromise = null;
          throw err;
        });
      }

      const tts = await this.fallbackTtsPromise;
      if (token !== this.playbackToken) return;

      this.emit({ status: "synthesizing", modelProgress: null });

      for (const chunkText of chunks) {
        if (token !== this.playbackToken) return;
        const rawAudio = await tts.generate(chunkText, { voice, speed: 1 });
        if (token !== this.playbackToken) return;
        const blob = rawAudio.toBlob();
        this.activeGeneratedBlobs.push(blob);
        this.audioQueue.push(blob);
        void this.drainQueue(token);
      }

      if (token === this.playbackToken) {
        this.synthesisDone = true;
      }
    } catch (err: any) {
      if (token === this.playbackToken) {
        this.emit({
          status: "error",
          modelProgress: null,
          errorMessage: err?.message || "Could not load or run Kokoro TTS."
        });
      }
    }
  }

  async toggleSpeak(id: string, rawText: string, voice: string = DEFAULT_VOICE) {
    if (this.snapshot.activeId === id && this.snapshot.status !== "error" && this.snapshot.status !== "idle") {
      this.stop();
      return;
    }

    const chunks = splitIntoSpeechChunks(rawText);
    if (chunks.length === 0) {
      this.emit({
        activeId: id,
        status: "error",
        modelProgress: null,
        errorMessage: "No readable text in this message."
      });
      return;
    }

    // Stop any previous playback cleanly before starting new message
    this.cleanupAudioElement();
    this.playbackToken += 1;
    const token = this.playbackToken;
    const cacheKey = `${voice}:${chunks.join(" ")}`;

    this.audioQueue = [];
    this.isPlayingQueue = false;
    this.synthesisDone = false;
    this.activeCacheKey = cacheKey;
    this.activeGeneratedBlobs = [];

    const cachedBlobs = this.cache.get(cacheKey);
    if (cachedBlobs && cachedBlobs.length > 0) {
      this.emit({
        activeId: id,
        status: "playing",
        modelProgress: null,
        errorMessage: null
      });
      this.audioQueue = [...cachedBlobs];
      this.synthesisDone = true;
      void this.drainQueue(token);
      return;
    }

    this.emit({
      activeId: id,
      status: "loading_model",
      modelProgress: null,
      errorMessage: null
    });

    const worker = this.ensureWorker();
    if (worker) {
      worker.postMessage({
        type: "synthesize",
        requestId: String(token),
        chunks,
        voice,
        speed: 1
      });
    } else {
      await this.runOnMainThread(token, chunks, voice);
    }
  }
}

export const kokoroTtsPlayer = new KokoroTtsPlayer();

import { KokoroTTS } from "kokoro-js";

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

let ttsPromise: Promise<KokoroTTS> | null = null;

async function getTtsModel(requestId: string): Promise<KokoroTTS> {
  if (!ttsPromise) {
    ttsPromise = KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (progressInfo: any) => {
        if (progressInfo && typeof progressInfo.progress === "number") {
          self.postMessage({
            type: "model_progress",
            requestId,
            progress: Math.round(progressInfo.progress)
          });
        }
      }
    }).catch((err) => {
      ttsPromise = null;
      throw err;
    });
  }
  return ttsPromise;
}

self.addEventListener("message", async (event: MessageEvent) => {
  const { type, requestId, chunks, voice, speed } = event.data || {};
  if (type !== "synthesize" || !requestId || !Array.isArray(chunks)) return;

  try {
    self.postMessage({ type: "status", requestId, status: "loading_model" });
    const tts = await getTtsModel(requestId);

    self.postMessage({ type: "status", requestId, status: "synthesizing" });
    for (let i = 0; i < chunks.length; i++) {
      const chunkText = String(chunks[i] || "").trim();
      if (!chunkText) continue;

      const rawAudio = await tts.generate(chunkText, {
        voice: voice || "af_heart",
        speed: typeof speed === "number" ? speed : 1
      });
      const blob = rawAudio.toBlob();
      const wavBuffer = await blob.arrayBuffer();

      self.postMessage(
        {
          type: "chunk",
          requestId,
          index: i,
          total: chunks.length,
          wavBuffer
        },
        [wavBuffer] as any
      );
    }

    self.postMessage({ type: "done", requestId });
  } catch (err: any) {
    self.postMessage({
      type: "error",
      requestId,
      error: err?.message || "Failed to generate speech audio."
    });
  }
});

import React, { useState, useRef, useEffect } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { apiUrl } from "../utils/apiUrl";

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  compact?: boolean;
  label?: string;
  fullWidthOnMobile?: boolean;
  onError?: (message: string) => void;
}

const MAX_RECORDING_SECONDS = 120;

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("Failed to encode recorded audio."));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const VoiceDictationButton: React.FC<VoiceDictationButtonProps> = ({
  onTranscript,
  disabled = false,
  compact = false,
  label = "Dictate",
  fullWidthOnMobile = false,
  onError,
}) => {
  const [status, setStatus] = useState<"idle" | "recording" | "transcribing">("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isUnmountedRef = useRef(false);

  const reportError = (msg: string) => {
    if (onError) {
      onError(msg);
    } else {
      setLocalError(msg);
    }
  };

  const cleanupMedia = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      cleanupMedia();
    };
  }, []);

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    if (isUnmountedRef.current) return;
    if (blob.size === 0) {
      setStatus("idle");
      reportError("No audio was captured. Please try speaking closer to the microphone.");
      return;
    }

    setStatus("transcribing");
    try {
      const audioBase64 = await blobToBase64(blob);
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(apiUrl("/api/transcribe"), {
        method: "POST",
        headers,
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || "audio/webm",
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : {};

      if (!response.ok) {
        throw new Error(data.error || "Speech transcription failed.");
      }

      const transcript = typeof data.text === "string" ? data.text.trim() : "";
      if (!transcript) {
        reportError("No speech detected in the recording.");
      } else if (!isUnmountedRef.current) {
        onTranscript(transcript);
      }
    } catch (err: any) {
      if (!isUnmountedRef.current) {
        reportError(err?.message || "Could not transcribe audio.");
      }
    } finally {
      if (!isUnmountedRef.current) {
        setStatus("idle");
        setElapsedSeconds(0);
      }
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      cleanupMedia();
      setStatus("idle");
    }
  };

  const startRecording = async () => {
    setLocalError(null);
    if (onError) onError("");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
      reportError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = pickSupportedAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const effectiveMime = recorder.mimeType || preferredMime || "audio/webm";
        const recordedBlob = new Blob(chunksRef.current, { type: effectiveMime });
        chunksRef.current = [];
        cleanupMedia();
        void transcribeBlob(recordedBlob, effectiveMime);
      };

      recorder.onerror = () => {
        cleanupMedia();
        if (!isUnmountedRef.current) {
          setStatus("idle");
          setElapsedSeconds(0);
          reportError("Microphone recording encountered an error.");
        }
      };

      setElapsedSeconds(0);
      setStatus("recording");
      recorder.start();

      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (err: any) {
      cleanupMedia();
      setStatus("idle");
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        reportError("Microphone permission was denied. Please allow microphone access to dictate.");
      } else {
        reportError("Could not access your microphone.");
      }
    }
  };

  const handleClick = () => {
    if (status === "recording") {
      stopRecording();
    } else if (status === "idle") {
      void startRecording();
    }
  };

  return (
    <div
      className={
        fullWidthOnMobile
          ? "flex w-full sm:w-auto flex-col items-stretch sm:items-start gap-1"
          : "inline-flex flex-col items-start gap-1"
      }
    >
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || status === "transcribing"}
        aria-label={
          status === "recording"
            ? "Stop recording and transcribe"
            : status === "transcribing"
              ? "Transcribing speech to text"
              : `${label} using voice`
        }
        title={
          status === "recording"
            ? "Stop recording and transcribe"
            : status === "transcribing"
              ? "Transcribing audio..."
              : "Record voice to convert speech to text"
        }
        className={`min-h-[44px] sm:min-h-0 rounded-md font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ${
          fullWidthOnMobile ? "w-full sm:w-auto px-4 py-2.5 sm:py-2" : compact ? "px-3 py-2" : "px-3 py-2 sm:py-1.5"
        } ${
          status === "recording"
            ? "bg-[#A84A4A] text-[#F6F5E9] border border-[#8F3C3C] hover:bg-[#8F3C3C]"
            : "secondary-btn"
        }`}
      >
        {status === "recording" ? (
          <>
            <Square className="w-3.5 h-3.5 fill-current shrink-0" />
            <span className="font-mono tabular-nums">Stop {formatDuration(elapsedSeconds)}</span>
          </>
        ) : status === "transcribing" ? (
          <>
            <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            <span>Transcribing...</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </>
        )}
      </button>

      {localError && (
        <span className="text-[11px] text-red-700 dark:text-red-400 font-medium" role="alert">
          {localError}
        </span>
      )}
    </div>
  );
};

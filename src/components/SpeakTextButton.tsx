import React, { useEffect, useState } from "react";
import { Volume2, Square, Loader2, AlertCircle } from "lucide-react";
import { kokoroTtsPlayer, sanitizeTextForSpeech, TtsSnapshot } from "../utils/ttsPlayer";

interface SpeakTextButtonProps {
  id: string;
  text: string;
  authorName?: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const SpeakTextButton: React.FC<SpeakTextButtonProps> = ({
  id,
  text,
  authorName,
  label = "Listen",
  compact = false,
  className = ""
}) => {
  const [ttsState, setTtsState] = useState<TtsSnapshot>(() => kokoroTtsPlayer.getSnapshot());

  useEffect(() => {
    return kokoroTtsPlayer.subscribe(setTtsState);
  }, []);

  const speakableText = sanitizeTextForSpeech(text);
  if (!speakableText) return null;

  const isThisTarget = ttsState.activeId === id;
  const isBusy =
    isThisTarget && (ttsState.status === "loading_model" || ttsState.status === "synthesizing");
  const isPlaying = isThisTarget && ttsState.status === "playing";
  const hasError = isThisTarget && ttsState.status === "error";

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    void kokoroTtsPlayer.toggleSpeak(id, text);
  };

  let buttonText = label;
  if (isThisTarget) {
    if (ttsState.status === "loading_model") {
      buttonText =
        ttsState.modelProgress !== null ? `Loading voice ${ttsState.modelProgress}%` : "Loading voice...";
    } else if (ttsState.status === "synthesizing") {
      buttonText = "Preparing audio...";
    } else if (ttsState.status === "playing") {
      buttonText = "Stop";
    }
  }

  const ariaDescription = isPlaying || isBusy
    ? "Stop reading message aloud"
    : authorName
      ? `Read message from ${authorName} aloud`
      : "Read message aloud";

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        aria-label={ariaDescription}
        aria-pressed={isPlaying || isBusy}
        title={ariaDescription}
        className={`${
          isPlaying ? "accent-btn" : "secondary-btn"
        } ${
          compact
            ? "min-h-[36px] sm:min-h-0 px-2.5 py-1 text-[11px]"
            : "min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:py-1 text-xs"
        } rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${className}`}
      >
        {isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : isPlaying ? (
          <Square className="w-3 h-3 fill-current shrink-0" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{buttonText}</span>
      </button>

      {hasError && ttsState.errorMessage && (
        <span
          role="status"
          className="text-[10px] text-red-700 bg-red-100 border border-red-300 px-2 py-0.5 rounded inline-flex items-center gap-1"
        >
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{ttsState.errorMessage}</span>
        </span>
      )}
    </div>
  );
};

import React from "react";

/**
 * Parses plain text and splits words, wrapping the first 40-50% of characters
 * in a structural strong tag to enhance reading focus (Bionic Reading).
 */
export function renderBionicReading(text: string): React.ReactNode {
  if (!text) return "";
  
  // Split into words and keep spaces/punctuation
  const parts = text.split(/(\s+)/);
  
  return (
    <>
      {parts.map((part, index) => {
        // If it's whitespace, render as is
        if (/^\s+$/.test(part)) {
          return <span key={index}>{part}</span>;
        }

        // Match the core alphanumeric word and any trailing punctuation
        const match = part.match(/^([a-zA-Z0-9]+)(.*)$/);
        if (!match) {
          return <span key={index}>{part}</span>;
        }

        const [, word, punctuation] = match;
        if (!word) {
          return <span key={index}>{part}</span>;
        }

        // Calculate bionic slice length (first 40-50%)
        const sliceLen = Math.max(1, Math.ceil(word.length * 0.4));
        const boldPart = word.substring(0, sliceLen);
        const normalPart = word.substring(sliceLen);

        return (
          <span key={index}>
            <strong className="font-semibold opacity-100">{boldPart}</strong>
            <span className="opacity-80">{normalPart}</span>
            <span>{punctuation}</span>
          </span>
        );
      })}
    </>
  );
}

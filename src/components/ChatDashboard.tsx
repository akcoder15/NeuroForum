import React, { useState, useEffect, useRef } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { renderBionicReading } from "../utils/bionic";
import { GifPlayer } from "./GifPlayer";
import { Category } from "../types";
import { apiUrl } from "../utils/apiUrl";
import { VoiceDictationButton } from "./VoiceDictationButton";
import { SpeakTextButton } from "./SpeakTextButton";
import { kokoroTtsPlayer } from "../utils/ttsPlayer";
import { Send, Hash, Award, HelpCircle, Tag, MessageCircle, Trash2 } from "lucide-react";

interface ChatMessage {
  message_id: string;
  category_id: string;
  author_id: string;
  raw_content: string;
  created_at: string;
  tag: string | null;
  author_username?: string;
  author_trust_level?: number;
  author_bio?: string;
}

export const ChatDashboard: React.FC = () => {
  const { user, settings } = useAccessibility();
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDeleteMessage = async (messageId: string) => {
    if (!messageId) {
      setError("Cannot delete message: Missing message ID.");
      return;
    }
    setError(null);
    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl(`/api/chat/${encodeURIComponent(messageId)}`), {
        method: "DELETE",
        headers
      });

      if (!response.ok && response.status !== 404) {
        let errorMsg = "Failed to delete chat message.";
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await response.json();
          errorMsg = data.error || errorMsg;
        } else {
          const text = await response.text();
          if (response.status === 403 || text.includes("403 Forbidden")) {
            errorMsg = "Permission denied: You can only delete messages that you created.";
          } else if (response.status === 401 || text.includes("401 Unauthorized")) {
            errorMsg = "Session expired. Please sign in again.";
          } else {
            const cleanText = text.replace(/<[^>]*>?/gm, "").trim();
            errorMsg = cleanText || `Error ${response.status}`;
          }
        }
        throw new Error(errorMsg);
      }

      setMessages(prev => prev.filter(m => m.message_id !== messageId));
      setConfirmDeleteId(null);
    } catch (err: any) {
      setError(err.message || "An error occurred while deleting.");
    }
  };

  const messageEndRef = useRef<HTMLDivElement | null>(null);

  const availableTags = ["ADVICE WANTED", "JUST SHARING", "QUESTION", "COMMUNITY TIP", "RESOURCE"];

  // Fetch Categories on mount
  useEffect(() => {
    async function fetchCategories() {
      try {
        const response = await fetch(apiUrl("/api/categories"));
        if (response.ok) {
          const data = await response.json();
          setCategories(data);
          if (data.length > 0) {
            setActiveCategory(data[0]);
          }
        }
      } catch (err) {
        console.error("Failed to load categories for chat:", err);
      }
    }
    fetchCategories();
  }, []);

  // Fetch Messages for Selected Channel with background polling (every 4 seconds)
  useEffect(() => {
    if (!activeCategory) return;

    let isMounted = true;

    async function fetchMessages(isInitial = false) {
      if (isInitial) {
        setIsLoadingMessages(true);
        setError(null);
      }
      try {
        const token = localStorage.getItem("session_token");
        const headers: HeadersInit = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const response = await fetch(apiUrl(`/api/chat?category=${activeCategory?.category_id}`), { headers });
        if (response.ok && isMounted) {
          const data = await response.json();
          setMessages(data || []);
        }
      } catch (err) {
        console.error("Error fetching chat messages:", err);
        if (isInitial && isMounted) {
          setError("Could not retrieve messages safely.");
        }
      } finally {
        if (isInitial && isMounted) {
          setIsLoadingMessages(false);
        }
      }
    }

    // Initial load
    fetchMessages(true);

    // Set up polling interval (every 4000ms)
    const intervalId = setInterval(() => {
      fetchMessages(false);
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      kokoroTtsPlayer.stop();
    };
  }, [activeCategory]);

  // Scroll to bottom whenever messages list changes
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: settings.disable_animations ? "auto" : "smooth" });
  }, [messages, settings.disable_animations]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !activeCategory) return;

    setError(null);
    setIsSending(true);

    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl("/api/chat/new"), {
        method: "POST",
        headers,
        body: JSON.stringify({
          category_id: activeCategory.category_id,
          raw_content: newMessageText,
          tag: activeTag
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to send chat message.");
      }

      setMessages(prev => [...prev, data]);
      setNewMessageText("");
      setActiveTag(null);
    } catch (err: any) {
      setError(err.message || "Could not publish your message.");
    } finally {
      setIsSending(false);
    }
  };

  const parseMessageContent = (content: string) => {
    const gifRegex = /(https?:\/\/\S+?\.gif)/gi;
    const parts = content.split(gifRegex);
    if (parts.length === 1) {
      return (
        <div className="text-sm leading-relaxed max-w-[65ch]">
          {settings.font_style === "bionic_reading" ? (
            renderBionicReading(content)
          ) : (
            <span>{content}</span>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-2 text-sm leading-relaxed max-w-[65ch]">
        {parts.map((part, idx) => {
          if (part.match(gifRegex)) {
            return <GifPlayer key={idx} src={part} alt="Shared animated sensory loop" />;
          }
          return (
            <span key={idx}>
              {settings.font_style === "bionic_reading" ? (
                renderBionicReading(part)
              ) : (
                part
              )}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-5 sm:py-8 text-left transition-colors duration-150">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-stretch md:min-h-[600px]">
        {/* Left column sidebar - CHANNELS */}
        <div className="md:col-span-3 flex flex-col space-y-4">
          <div className="forum-card p-4 rounded-lg flex flex-col h-full">
            <span className="text-xs font-mono font-bold uppercase tracking-wider block mb-3 md:mb-4 border-b soft-border pb-2 opacity-80">
              CHANNELS
            </span>
            <nav className="grid grid-cols-2 gap-2 md:flex md:flex-col md:space-y-1.5 md:gap-0 flex-1">
              {categories.map((cat) => (
                <button
                  key={cat.category_id}
                  onClick={() => setActiveCategory(cat)}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold flex items-center space-x-2 transition-colors cursor-pointer ${
                    activeCategory?.category_id === cat.category_id
                      ? "active-pill font-bold"
                      : "inactive-pill"
                  }`}
                >
                  <Hash className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{cat.title}</span>
                </button>
              ))}
            </nav>

            {/* Helpful, low-stimulation tip card */}
            <div className="mt-4 md:mt-auto p-3.5 bg-[#9C8EB9]/10 border border-[#9C8EB9]/20 rounded-lg text-xs space-y-1.5 md:space-y-2 leading-relaxed">
              <span className="font-bold text-[#9C8EB9] block uppercase tracking-wider text-[9px] font-mono">
                Community Tip
              </span>
              <p className="mb-0 opacity-90 text-[11px]">
                Remember to use clear context labels or helpful conversational tags if you're introducing potentially sensory-sensitive discussions.
              </p>
            </div>
          </div>
        </div>

        {/* Right column - CHANNEL CONVERSATION FEED */}
        <div className="md:col-span-9 flex flex-col justify-between forum-card rounded-lg overflow-hidden relative">
          {/* Header metadata */}
          <div className="p-4 border-b soft-border flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-xs opacity-75 font-mono">Channel Feed</span>
              <h1 className="font-serif font-bold text-lg sm:text-xl leading-tight flex items-center gap-1.5 text-[#4A5B44]">
                <Hash className="w-4 h-4 text-[#4A5B44] shrink-0" />
                {activeCategory?.title || "Active Feed"}
              </h1>
            </div>
            <div className="text-[10px] font-mono opacity-70">
              Messages are persistent and chronological
            </div>
          </div>

          {/* Conversation stream box */}
          <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-5 sm:space-y-6 max-h-[55vh] md:max-h-[420px] min-h-[260px] md:min-h-[300px]">
            {isLoadingMessages ? (
              <div className="text-center py-12 text-xs font-mono opacity-75">
                Connecting to stream safely...
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-16 opacity-80 text-xs max-w-sm mx-auto space-y-2">
                <MessageCircle className="w-10 h-10 mx-auto opacity-45 text-[#4A5B44]" />
                <p className="font-serif font-bold text-base text-[#4A5B44]">Welcome to #{activeCategory?.title}</p>
                <p>This is the very beginning of the safe discussion feed for {activeCategory?.title?.toLowerCase()}. Share direct questions or pleasant hyperfixations!</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = user && msg.author_id === user.user_id;

                return (
                  <div key={msg.message_id} className="flex flex-col space-y-1 items-start w-full max-w-2xl">
                    {/* Message Meta header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full text-[10px] opacity-75">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-bold">{msg.author_username}</span>
                        <span className="opacity-50">•</span>
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#4A5B44]/10 text-[#4A5B44] rounded flex items-center gap-0.5 font-bold">
                          <Award className="w-2.5 h-2.5" /> Lvl {msg.author_trust_level}
                        </span>
                        <span className="opacity-50">•</span>
                        <span>
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {isMe && (
                        confirmDeleteId === msg.message_id ? (
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[9px] text-red-600 font-bold">Delete?</span>
                            <button
                              onClick={() => handleDeleteMessage(msg.message_id)}
                              className="px-1.5 py-0.5 bg-red-600 text-white rounded text-[9px] font-bold hover:bg-red-700 transition cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 bg-gray-200 text-gray-700 rounded text-[9px] font-bold hover:bg-gray-300 transition cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(msg.message_id)}
                            className="text-[9px] text-red-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3 text-red-600" />
                            <span>Delete</span>
                          </button>
                        )
                      )}
                    </div>

                    {/* Optional clarifying conversational label */}
                    {msg.tag && (
                      <span className="bg-[#9C8EB9]/20 text-[#2B2F23] dark:text-[#ECEBE0] border border-[#9C8EB9]/40 px-1.5 py-0.5 rounded text-[9px] font-bold font-mono tracking-wide uppercase">
                        {msg.tag}
                      </span>
                    )}

                    {/* Message text bubble card */}
                    <div className="p-4 rounded-lg bg-[#4A5B44]/5 border border-[#DFE0D2] w-full text-left shadow-sm">
                      {parseMessageContent(msg.raw_content)}

                      {/* Author Bio Preference banner inline */}
                      {msg.author_bio && (
                        <div className="mt-2.5 bg-[#4A5B44]/5 px-2.5 py-1 rounded text-[10px] opacity-80 italic border-l border-[#4A5B44]/20">
                          Bio preference: {msg.author_bio}
                        </div>
                      )}

                      <div className="mt-2.5 pt-2 border-t soft-border/60 flex items-center justify-end">
                        <SpeakTextButton
                          id={`chat-${msg.message_id}`}
                          text={msg.raw_content}
                          authorName={msg.author_username}
                          label="Listen"
                          compact
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messageEndRef} />
          </div>

          {/* Form write panel */}
          <div className="p-4 border-t soft-border">
            {user ? (
              <form onSubmit={handleSendMessage} className="space-y-3">
                {/* 1. Optional Conversational Intent Label selector */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-semibold opacity-75 flex items-center gap-0.5">
                    <Tag className="w-3 h-3" /> Conversational Label:
                  </span>
                  {availableTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setActiveTag(activeTag === t ? null : t)}
                      className={`px-2.5 py-1.5 sm:px-2 sm:py-0.5 rounded text-[9px] font-bold font-mono border transition cursor-pointer ${
                        activeTag === t
                          ? "bg-[#4A5B44] border-[#4A5B44] text-white"
                          : "bg-transparent border-[#DFE0D2] hover:border-slate-400"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* 2. Chat message input */}
                <div className="flex flex-col">
                  <label htmlFor="chat-message-text" className="sr-only">Write message</label>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
                    <input
                      id="chat-message-text"
                      type="text"
                      required
                      value={newMessageText}
                      onChange={(e) => setNewMessageText(e.target.value)}
                      placeholder={`Send message to #${activeCategory?.title}...`}
                      className="min-w-0 flex-1 w-full sm:w-auto px-3 py-2.5 sm:py-2 text-sm rounded outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                      <VoiceDictationButton
                        compact
                        label="Voice"
                        disabled={isSending}
                        onTranscript={(text) =>
                          setNewMessageText((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text))
                        }
                        onError={(msg) => setError(msg || null)}
                      />
                      <button
                        id="send-chat-message-btn"
                        type="submit"
                        disabled={isSending || !newMessageText.trim()}
                        className="accent-btn shrink-0 min-h-[44px] sm:min-h-0 px-4 py-2 rounded-md font-semibold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>{isSending ? "Sending..." : "Send"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="p-2 bg-red-100 border border-red-300 text-red-800 rounded text-xs font-medium">
                    {error}
                  </div>
                )}
              </form>
            ) : (
              <div className="p-3 text-center text-xs opacity-80">
                Please <button type="button" onClick={() => window.location.reload()} className="underline font-bold text-emerald-700">login</button> to post chat messages.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

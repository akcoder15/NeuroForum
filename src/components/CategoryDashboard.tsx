import React, { useState, useEffect } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { renderBionicReading } from "../utils/bionic";
import { Category, Thread } from "../types";
import { apiUrl } from "../utils/apiUrl";
import { VoiceDictationButton } from "./VoiceDictationButton";
import { SpeakTextButton } from "./SpeakTextButton";
import { kokoroTtsPlayer } from "../utils/ttsPlayer";
import { BookOpen, Calendar, ChevronRight, MessageSquare, Plus, AlertCircle, Eye, ShieldAlert, Pin } from "lucide-react";

interface CategoryDashboardProps {
  setPage: (page: string) => void;
  setSelectedThreadId: (id: string) => void;
}

const getRevealedStorageKey = (userId?: string | null) =>
  `neuroforum_revealed_threads_${userId || "guest"}`;

const readStoredRevealedIds = (userId?: string | null): string[] => {
  try {
    const raw = localStorage.getItem(getRevealedStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

const writeStoredRevealedIds = (userId: string | null | undefined, ids: string[]) => {
  try {
    localStorage.setItem(getRevealedStorageKey(userId), JSON.stringify(Array.from(new Set(ids)).slice(-500)));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
};

export const CategoryDashboard: React.FC<CategoryDashboardProps> = ({ setPage, setSelectedThreadId }) => {
  const { user, settings, updateSettings } = useAccessibility();
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [paginationInfo, setPaginationInfo] = useState({ totalPages: 1, totalCount: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isComposing, setIsComposing] = useState(false);

  // New Thread Form state
  const [newThreadTitle, setNewThreadTitle] = useState("");
  const [newThreadContent, setNewThreadContent] = useState("");
  const [contentWarning, setContentWarning] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Keep track of revealed thread content warning shields (restored from localStorage + user settings)
  const [revealedThreads, setRevealedThreads] = useState<Record<string, boolean>>(() => {
    const initialMap: Record<string, boolean> = {};
    for (const id of readStoredRevealedIds(user?.user_id)) {
      initialMap[id] = true;
    }
    for (const id of settings.revealed_thread_ids || []) {
      initialMap[id] = true;
    }
    return initialMap;
  });

  // Sync revealed thread IDs whenever user or persisted server settings change
  useEffect(() => {
    const storedForUser = readStoredRevealedIds(user?.user_id);
    const guestStored = user?.user_id ? readStoredRevealedIds(null) : [];
    const serverIds = settings.revealed_thread_ids || [];
    const mergedIds = Array.from(new Set([...storedForUser, ...guestStored, ...serverIds])).slice(-500);

    setRevealedThreads(() => {
      const next: Record<string, boolean> = {};
      for (const id of mergedIds) {
        next[id] = true;
      }
      return next;
    });

    if (mergedIds.length > 0) {
      writeStoredRevealedIds(user?.user_id, mergedIds);
    }
  }, [user?.user_id, settings.revealed_thread_ids]);

  // Load Categories on mount
  useEffect(() => {
    async function loadCategories() {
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
        console.error("Error fetching categories:", err);
      }
    }
    loadCategories();
    return () => {
      kokoroTtsPlayer.stop();
    };
  }, []);

  // Fetch threads when active category or page changes
  useEffect(() => {
    if (!activeCategory) return;
    
    async function fetchThreads() {
      setIsLoading(true);
      try {
        const token = localStorage.getItem("session_token");
        const headers: HeadersInit = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const response = await fetch(apiUrl(`/api/threads?category=${activeCategory?.category_id}&page=${currentPage}`), { headers });
        if (response.ok) {
          const data = await response.json();
          setThreads(data.threads || []);
          setPaginationInfo({
            totalPages: data.pagination?.totalPages || 1,
            totalCount: data.pagination?.totalCount || 0
          });
        }
      } catch (err) {
        console.error("Failed to fetch threads:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchThreads();
  }, [activeCategory, currentPage]);

  const handleComposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!newThreadTitle.trim() || !newThreadContent.trim()) {
      setError("Please fill out both the thread title and the body content.");
      return;
    }

    if (newThreadTitle.length > 150) {
      setError("Title must be 150 characters or less.");
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl("/api/threads/new"), {
        method: "POST",
        headers,
        body: JSON.stringify({
          category_id: activeCategory?.category_id,
          title: newThreadTitle,
          raw_content: newThreadContent,
          content_warning_tag: contentWarning || null
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to create thread");
      }

      // Success cleanup
      setNewThreadTitle("");
      setNewThreadContent("");
      setContentWarning("");
      setIsComposing(false);
      
      // Reload threads
      setCurrentPage(1);
      const threadsResp = await fetch(apiUrl(`/api/threads?category=${activeCategory?.category_id}&page=1`), { headers });
      if (threadsResp.ok) {
        const d = await threadsResp.json();
        setThreads(d.threads || []);
        setPaginationInfo({
          totalPages: d.pagination?.totalPages || 1,
          totalCount: d.pagination?.totalCount || 0
        });
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectThread = (threadId: string) => {
    setSelectedThreadId(threadId);
    setPage("discussion");
  };

  const handleRevealThread = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent navigating on clicking reveal
    const nextRevealedMap = { ...revealedThreads, [threadId]: true };
    setRevealedThreads(nextRevealedMap);

    const updatedIds = Array.from(
      new Set([
        ...readStoredRevealedIds(user?.user_id),
        ...(settings.revealed_thread_ids || []),
        ...Object.keys(nextRevealedMap).filter(id => nextRevealedMap[id])
      ])
    ).slice(-500);

    writeStoredRevealedIds(user?.user_id, updatedIds);
    if (user) {
      void updateSettings({ revealed_thread_ids: updatedIds });
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 sm:py-8 text-left transition-colors duration-150">
      {/* Category selector pill layout */}
      <div className="mb-5 sm:mb-6">
        <span className="text-xs font-mono font-bold uppercase tracking-wider block mb-2 opacity-75">
          Select Topic Workspace:
        </span>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat.category_id}
              onClick={() => {
                setActiveCategory(cat);
                setCurrentPage(1);
                setIsComposing(false);
              }}
              className={`px-3.5 py-2.5 sm:px-4 sm:py-2 min-h-[42px] sm:min-h-0 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                activeCategory?.category_id === cat.category_id
                  ? "active-pill font-bold"
                  : "inactive-pill"
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Category Header */}
      {activeCategory && (
        <div className="forum-card p-5 sm:p-6 rounded-lg mb-6 sm:mb-8 border-l-4 border-[#4A5B44] shadow-sm">
          <h1 className="font-serif font-bold text-2xl sm:text-3xl tracking-tight mb-2 text-[#4A5B44]">
            {activeCategory.title}
          </h1>
          <p className="opacity-90 text-sm leading-relaxed mb-0">
            {activeCategory.description}
          </p>
        </div>
      )}

      {/* Actions line - Start compose button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-6">
        <h2 className="font-serif font-bold text-xl sm:text-2xl text-[#4A5B44]">
          Discussions
        </h2>
        {user && !isComposing && (
          <button
            onClick={() => setIsComposing(true)}
            className="accent-btn min-h-[44px] sm:min-h-0 px-4 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Thread</span>
          </button>
        )}
      </div>

      {/* COMPOSITION FORM BLOCK */}
      {isComposing && (
        <div className="forum-card p-5 sm:p-6 rounded-lg mb-6 sm:mb-8 border border-emerald-700/30">
          <h3 className="font-sans font-bold text-lg mb-4">
            Compose New Discussion Thread
          </h3>
          <form onSubmit={handleComposeSubmit} className="space-y-4">
            {/* Title */}
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="thread-title" className="text-xs font-semibold">
                  Thread Title <span className="opacity-75">(Max 150 characters)</span>
                </label>
                <VoiceDictationButton
                  compact
                  label="Dictate Title"
                  disabled={isSubmitting}
                  onTranscript={(text) =>
                    setNewThreadTitle((prev) =>
                      (prev.trim() ? `${prev.trimEnd()} ${text}` : text).slice(0, 150)
                    )
                  }
                  onError={(msg) => setError(msg || null)}
                />
              </div>
              <input
                id="thread-title"
                type="text"
                maxLength={150}
                required
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                placeholder="e.g. Tips for sound regulation at grocery stores"
                className="px-3 py-2 text-sm rounded outline-none"
              />
            </div>

            {/* Content Warning Tag */}
            <div className="flex flex-col">
              <label htmlFor="content-warning" className="text-xs font-semibold mb-1">
                Content Warning / Sensitivity Shield Tag <span className="opacity-75 text-[10px] font-normal">(Optional. Blurs content for other readers)</span>
              </label>
              <input
                id="content-warning"
                type="text"
                value={contentWarning}
                onChange={(e) => setContentWarning(e.target.value)}
                placeholder="e.g. Sensory Overload, Crowds, Health discussion"
                className="px-3 py-2 text-sm rounded outline-none"
              />
            </div>

            {/* Body raw content */}
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="thread-body" className="text-xs font-semibold">
                  Post Content
                </label>
                <VoiceDictationButton
                  compact
                  label="Dictate Post"
                  disabled={isSubmitting}
                  onTranscript={(text) =>
                    setNewThreadContent((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text))
                  }
                  onError={(msg) => setError(msg || null)}
                />
              </div>
              <textarea
                id="thread-body"
                required
                rows={5}
                value={newThreadContent}
                onChange={(e) => setNewThreadContent(e.target.value)}
                placeholder="Type your discussion body or question here. Please write clearly, using short paragraphs for readability."
                className="px-3 py-2 text-sm rounded outline-none resize-y"
              />
            </div>

            {/* Error notifications */}
            {error && (
              <div className="p-3 bg-red-100 border border-red-300 text-red-800 rounded text-xs font-medium">
                {error}
              </div>
            )}

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="accent-btn w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded text-xs font-semibold cursor-pointer"
              >
                {isSubmitting ? "Publishing..." : "Publish Thread"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsComposing(false);
                  setError(null);
                }}
                className="secondary-btn w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DISCUSSIONS SINGLE-COLUMN TIMELINE MAP */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-12 text-sm font-mono opacity-80">
            Retrieving discussions safely...
          </div>
        ) : threads.length === 0 ? (
          <div className="forum-card p-12 rounded-lg text-center opacity-85 text-sm">
            There are no discussions in this channel yet. 
            {user ? " Be the first to start the conversation!" : " Sign in to write a post."}
          </div>
        ) : (
          threads.map((thread) => {
            const needsShield = thread.content_warning_tag && !revealedThreads[thread.thread_id];
            
            return (
              <div
                key={thread.thread_id}
                onClick={() => !needsShield && selectThread(thread.thread_id)}
                className={`forum-card p-5 sm:p-8 rounded-lg shadow-sm border border-[#DFE0D2] transition-all duration-150 relative ${
                  needsShield ? "overflow-hidden" : "cursor-pointer hover:border-[#4A5B44]/60 hover:shadow-md"
                }`}
              >
                {/* Content Warning Shield Layer */}
                {needsShield && (
                  <div 
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-[#EFF0E3]/90 backdrop-blur-[15px] border-2 border-dashed border-[#9C8EB9] rounded-lg"
                  >
                    <p className="text-[#9C8EB9] font-bold mb-3 sm:mb-4 uppercase tracking-widest text-xs">
                      Content Warning: {thread.content_warning_tag}
                    </p>
                    <button
                      onClick={(e) => handleRevealThread(thread.thread_id, e)}
                      className="min-h-[44px] sm:min-h-0 px-6 py-2 bg-[#9C8EB9] text-white rounded text-xs font-bold hover:brightness-110 cursor-pointer shadow-sm"
                    >
                      Reveal Content
                    </button>
                  </div>
                )}

                {/* Main Thread Content */}
                <div className="space-y-3">
                  {/* Top line metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs opacity-75">
                    {thread.is_pinned && (
                      <span className="flex items-center gap-0.5 bg-[#4A5B44] text-white px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    {thread.content_warning_tag && (
                      <span className="bg-[#9C8EB9]/20 text-[#2B2F23] border border-[#9C8EB9]/30 px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold">
                        CW: {thread.content_warning_tag}
                      </span>
                    )}
                    <span>Posted {new Date(thread.created_at).toLocaleDateString()}</span>
                    <span>by <strong className="underline">{thread.creator_username}</strong></span>
                  </div>

                  {/* Title */}
                  <h3 className="font-serif font-semibold text-xl md:text-2xl tracking-tight hover:underline text-[#2B2F23] leading-snug">
                    {settings.font_style === "bionic_reading" ? (
                      renderBionicReading(thread.title)
                    ) : (
                      thread.title
                    )}
                  </h3>

                  {/* Creator Communication Style Bio (if set) */}
                  {thread.creator_bio && (
                    <div className="bg-[#4A5B44]/5 p-2.5 rounded text-[11px] opacity-90 border-l-2 border-[#4A5B44]/20 italic">
                      Author communication preference: {thread.creator_bio}
                    </div>
                  )}

                  {/* Click to open text hint & Listen button */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-[#4A5B44] font-bold underline decoration-2 underline-offset-4">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>View discussion timeline</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                    {!needsShield && (
                      <SpeakTextButton
                        id={`forum-thread-${thread.thread_id}`}
                        text={thread.title}
                        authorName={thread.creator_username}
                        label="Listen"
                        compact
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* HARD NUMBERED PAGINATION BLOCK */}
      {settings.enable_pagination && paginationInfo.totalPages > 1 && (
        <div className="border-t soft-border mt-8 pt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="secondary-btn text-xs min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          
          {Array.from({ length: paginationInfo.totalPages }, (_, idx) => {
            const pageVal = idx + 1;
            return (
              <button
                key={pageVal}
                onClick={() => setCurrentPage(pageVal)}
                className={`text-xs min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 px-3 py-1.5 rounded font-mono ${
                  currentPage === pageVal ? "accent-btn" : "secondary-btn"
                }`}
              >
                {pageVal}
              </button>
            );
          })}

          <button
            onClick={() => setCurrentPage(prev => Math.min(paginationInfo.totalPages, prev + 1))}
            disabled={currentPage === paginationInfo.totalPages}
            className="secondary-btn text-xs min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <span>Next Page</span>
          </button>
        </div>
      )}
    </div>
  );
};

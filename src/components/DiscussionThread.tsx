import React, { useState, useEffect } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { renderBionicReading } from "../utils/bionic";
import { GifPlayer } from "./GifPlayer";
import { Thread, Post } from "../types";
import { apiUrl } from "../utils/apiUrl";
import { VoiceDictationButton } from "./VoiceDictationButton";
import { SpeakTextButton } from "./SpeakTextButton";
import { kokoroTtsPlayer } from "../utils/ttsPlayer";
import { ChevronLeft, MessageSquare, Reply, CornerDownRight, Award, AlertCircle, Trash2 } from "lucide-react";

interface DiscussionThreadProps {
  threadId: string;
  setPage: (page: string) => void;
}

export const DiscussionThread: React.FC<DiscussionThreadProps> = ({ threadId, setPage }) => {
  const { user, settings } = useAccessibility();
  const [thread, setThread] = useState<Thread | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Comment posting states
  const [newComment, setNewComment] = useState("");
  const [activeReplyToId, setActiveReplyToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDeletePost = async (postId: string) => {
    if (!postId) {
      setError("Cannot delete post: Missing post ID.");
      return;
    }
    setError(null);
    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl(`/api/posts/${encodeURIComponent(postId)}`), {
        method: "DELETE",
        headers
      });

      if (!response.ok && response.status !== 404) {
        let errorMsg = "Failed to delete post.";
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await response.json();
          errorMsg = data.error || errorMsg;
        } else {
          const text = await response.text();
          if (response.status === 403 || text.includes("403 Forbidden")) {
            errorMsg = "Permission denied: You can only delete posts that you created.";
          } else if (response.status === 401 || text.includes("401 Unauthorized")) {
            errorMsg = "Session expired. Please sign in again.";
          } else {
            const cleanText = text.replace(/<[^>]*>?/gm, "").trim();
            errorMsg = cleanText || `Error ${response.status}`;
          }
        }
        throw new Error(errorMsg);
      }

      setPosts(prev => prev.filter(p => p.post_id !== postId));
      setConfirmDeleteId(null);
    } catch (err: any) {
      setError(err.message || "An error occurred while deleting.");
    }
  };

  // Pagination for posts (if enabled)
  const [currentPage, setCurrentPage] = useState(1);
  const postsPerPage = 10; // Simple chunk size for comments

  useEffect(() => {
    let isMounted = true;

    async function loadThreadAndPosts(isInitial = false) {
      if (isInitial) {
        setIsLoading(true);
      }
      try {
        const token = localStorage.getItem("session_token");
        const headers: HeadersInit = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const response = await fetch(apiUrl(`/api/posts?thread_id=${threadId}`), { headers });
        if (response.ok && isMounted) {
          const data = await response.json();
          setThread(data.thread);
          setPosts(data.posts || []);
        }
      } catch (err) {
        console.error("Failed to fetch posts:", err);
      } finally {
        if (isInitial && isMounted) {
          setIsLoading(false);
        }
      }
    }

    // Initial load
    loadThreadAndPosts(true);

    // Set up polling interval (every 4000ms)
    const intervalId = setInterval(() => {
      loadThreadAndPosts(false);
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      kokoroTtsPlayer.stop();
    };
  }, [threadId]);

  const handlePostComment = async (parentId: string | null, content: string) => {
    if (!content.trim()) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl("/api/posts/new"), {
        method: "POST",
        headers,
        body: JSON.stringify({
          thread_id: threadId,
          parent_id: parentId,
          raw_content: content
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to post comment.");
      }

      // Append new post to local state and clear fields
      setPosts(prev => [...prev, data]);
      if (parentId === null) {
        setNewComment("");
      } else {
        setActiveReplyToId(null);
        setReplyContent("");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper: parses content for animated GIFs or normal text blocks
  const renderPostContent = (content: string) => {
    // Simple custom regex to catch standard image urls ending in .gif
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
            return <GifPlayer key={idx} src={part} alt="User-shared animated sensory graphic" />;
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

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm font-mono opacity-80">
        Loading discussion timeline...
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <h2 className="text-xl font-bold mb-4">Thread Not Found</h2>
        <button onClick={() => setPage("forum")} className="secondary-btn px-4 py-2 rounded text-xs font-semibold">
          Return to Forums
        </button>
      </div>
    );
  }

  // Nested comments organizing (1-level deep)
  const rootPosts = posts.filter(p => p.parent_id === null);
  const repliesMap = new Map<string, Post[]>();
  posts.filter(p => p.parent_id !== null).forEach(reply => {
    const parentId = reply.parent_id!;
    if (!repliesMap.has(parentId)) {
      repliesMap.set(parentId, []);
    }
    repliesMap.get(parentId)!.push(reply);
  });

  // Paginated root posts
  const indexOfLastPost = currentPage * postsPerPage;
  const indexOfFirstPost = indexOfLastPost - postsPerPage;
  const currentRootPosts = rootPosts.slice(indexOfFirstPost, indexOfLastPost);
  const totalPages = Math.ceil(rootPosts.length / postsPerPage) || 1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 sm:py-8 text-left transition-colors duration-150">
      {/* Back button */}
      <button
        onClick={() => setPage("forum")}
        className="secondary-btn mb-5 sm:mb-6 min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Return to Forums</span>
      </button>

      {/* Main Thread Card Header */}
      <div className="forum-card p-5 sm:p-8 rounded-lg mb-6 sm:mb-8 border-b-2 border-[#4A5B44] shadow-sm">
        {thread.content_warning_tag && (
          <span className="bg-[#9C8EB9]/20 text-[#2B2F23] border border-[#9C8EB9]/30 px-2.5 py-1 rounded text-[10px] font-mono uppercase font-bold inline-block mb-3">
            CW: {thread.content_warning_tag}
          </span>
        )}
        <h1 className="font-serif font-bold text-2xl sm:text-3xl md:text-4xl tracking-tight leading-tight text-[#4A5B44] mb-3 break-words">
          {settings.font_style === "bionic_reading" ? (
            renderBionicReading(thread.title)
          ) : (
            thread.title
          )}
        </h1>
        
        {/* Creator metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-t soft-border pt-3 mt-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 opacity-80">
            <div className="w-6 h-6 rounded-full bg-[#4A5B44]/20 text-[#4A5B44] flex items-center justify-center font-bold text-[10px] shrink-0">
              {thread.creator_username?.substring(0, 2).toUpperCase()}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5">
              <span className="font-semibold">{thread.creator_username}</span>
              <span className="opacity-70">•</span>
              <span className="opacity-70">Started {new Date(thread.created_at).toLocaleString()}</span>
            </div>
          </div>
          <SpeakTextButton
            id={`thread-title-${thread.thread_id}`}
            text={thread.title}
            authorName={thread.creator_username}
            label="Listen to title"
            compact
          />
        </div>
      </div>

      {/* TIMELINE COMMENT CARDS */}
      <div className="space-y-6">
        {rootPosts.length === 0 ? (
          <div className="forum-card p-8 rounded-lg text-center text-sm opacity-80">
            No comments yet. Write a message below to start the timeline discussion!
          </div>
        ) : (
          currentRootPosts.map((post) => {
            const replies = repliesMap.get(post.post_id) || [];
            const isReplying = activeReplyToId === post.post_id;

            return (
              <div key={post.post_id} className="space-y-4">
                {/* 1. Main Comment Row */}
                <div className="forum-card p-5 sm:p-8 rounded-lg relative shadow-sm border border-[#DFE0D2]">
                  {/* Author Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b soft-border pb-2.5 mb-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <div className="w-5 h-5 rounded-full bg-[#4A5B44]/20 text-[#4A5B44] flex items-center justify-center font-bold text-[9px] shrink-0">
                        {post.author_username?.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="font-semibold">{post.author_username}</span>
                      <span className="opacity-85 text-[9px] font-mono px-1.5 py-0.5 bg-[#4A5B44]/10 text-[#4A5B44] rounded flex items-center gap-0.5 font-bold">
                        <Award className="w-2.5 h-2.5" /> Lvl {post.author_trust_level}
                      </span>
                    </div>
                    <span className="text-[10px] opacity-70">
                      {new Date(post.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Comment Body */}
                  {renderPostContent(post.raw_content)}

                  {/* Communication Bio tip */}
                  {post.author_bio && (
                    <div className="mt-3 bg-[#4A5B44]/5 p-2.5 rounded text-[10px] opacity-80 border-l-2 border-[#4A5B44]/20 italic">
                      Author prefers: {post.author_bio}
                    </div>
                  )}

                  {/* Listen, Reply and Delete Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                    <SpeakTextButton
                      id={`post-${post.post_id}`}
                      text={post.raw_content}
                      authorName={post.author_username}
                      label="Listen"
                    />
                    {user && post.author_id === user.user_id && (
                      confirmDeleteId === post.post_id ? (
                        <div className="flex flex-wrap items-center gap-1.5 animate-fade-in">
                          <span className="text-[10px] text-red-600 font-semibold mr-1">Are you sure?</span>
                          <button
                            onClick={() => handleDeletePost(post.post_id)}
                            className="min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 bg-red-600 text-white rounded text-xs font-semibold hover:bg-red-700 transition cursor-pointer"
                          >
                            Yes, Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="secondary-btn min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(post.post_id)}
                          className="secondary-btn min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded text-xs font-semibold flex items-center gap-1 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                          <span>Delete</span>
                        </button>
                      )
                    )}
                    {user && (
                      <button
                        onClick={() => {
                          if (isReplying) {
                            setActiveReplyToId(null);
                          } else {
                            setActiveReplyToId(post.post_id);
                            setReplyContent("");
                          }
                        }}
                        className="secondary-btn min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        <span>Reply</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline nested reply box if active */}
                {isReplying && (
                  <div className="ml-3 sm:ml-8 p-4 rounded-lg bg-[#4A5B44]/5 border border-[#4A5B44]/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={`reply-text-${post.post_id}`} className="text-xs font-semibold block text-left">
                        Write nested reply to {post.author_username}
                      </label>
                      <VoiceDictationButton
                        compact
                        label="Dictate Reply"
                        disabled={isSubmitting}
                        onTranscript={(text) =>
                          setReplyContent((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text))
                        }
                      />
                    </div>
                    <textarea
                      id={`reply-text-${post.post_id}`}
                      required
                      rows={3}
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder={`Direct, helpful replies are appreciated...`}
                      className="w-full px-3 py-2 text-sm rounded bg-white outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handlePostComment(post.post_id, replyContent)}
                        disabled={isSubmitting}
                        className="accent-btn min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded text-xs font-semibold"
                      >
                        {isSubmitting ? "Posting..." : "Submit Reply"}
                      </button>
                      <button
                        onClick={() => setActiveReplyToId(null)}
                        className="secondary-btn min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. Nested Replies Display (1-level deep) */}
                {replies.length > 0 && (
                  <div className="ml-3 sm:ml-8 space-y-3 pl-2.5 sm:pl-3 border-l-2 soft-border">
                    {replies.map((reply) => (
                      <div key={reply.post_id} className="forum-card p-4 sm:p-5 rounded-lg bg-[#4A5B44]/5 border border-[#DFE0D2] shadow-sm animate-fade-in">
                        {/* Author metadata */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b soft-border pb-2 mb-3">
                          <div className="flex items-center space-x-2 text-xs">
                            <CornerDownRight className="w-3.5 h-3.5 text-[#4A5B44] shrink-0" />
                            <div className="w-4 h-4 rounded-full bg-[#4A5B44]/15 text-[#4A5B44] flex items-center justify-center font-bold text-[8px] shrink-0">
                              {reply.author_username?.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="font-semibold">{reply.author_username}</span>
                          </div>
                          <span className="text-[10px] opacity-70">
                            {new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {/* Content */}
                        {renderPostContent(reply.raw_content)}

                        {/* Actions for nested replies */}
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                          <SpeakTextButton
                            id={`reply-${reply.post_id}`}
                            text={reply.raw_content}
                            authorName={reply.author_username}
                            label="Listen"
                            compact
                          />
                          {user && reply.author_id === user.user_id && (
                            confirmDeleteId === reply.post_id ? (
                              <div className="flex items-center space-x-1.5 animate-fade-in">
                                <span className="text-[10px] text-red-600 font-semibold mr-1">Are you sure?</span>
                                <button
                                  onClick={() => handleDeletePost(reply.post_id)}
                                  className="px-2.5 py-0.5 bg-red-600 text-white rounded text-[10px] font-semibold hover:bg-red-700 transition cursor-pointer"
                                >
                                  Yes, Delete
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="secondary-btn px-2.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setConfirmDeleteId(reply.post_id)}
                                className="secondary-btn px-2.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3 text-red-600" />
                                <span>Delete</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* HARD NUMBERED PAGINATION BLOCK FOR POSTS */}
      {settings.enable_pagination && totalPages > 1 && (
        <div className="border-t soft-border mt-8 pt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="secondary-btn text-xs min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded font-semibold disabled:opacity-50"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }, (_, idx) => {
            const val = idx + 1;
            return (
              <button
                key={val}
                onClick={() => setCurrentPage(val)}
                className={`text-xs min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 px-2.5 py-1 rounded font-mono ${
                  currentPage === val ? "accent-btn" : "secondary-btn"
                }`}
              >
                {val}
              </button>
            );
          })}
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="secondary-btn text-xs min-h-[40px] sm:min-h-0 px-2.5 py-1 rounded font-semibold disabled:opacity-50"
          >
            Next Page
          </button>
        </div>
      )}

      {/* NEW COMMENT/REPLY FORM (TOP-LEVEL) */}
      {user ? (
        <div className="forum-card p-5 sm:p-8 rounded-lg mt-6 sm:mt-8 border border-[#DFE0D2] shadow-sm">
          <h3 className="font-serif font-bold text-lg mb-3 flex items-center gap-1.5 text-[#4A5B44]">
            <MessageSquare className="w-5 h-5 text-[#4A5B44]" />
            Write Top-level Comment
          </h3>

          <form onSubmit={(e) => { e.preventDefault(); handlePostComment(null, newComment); }} className="space-y-4">
            <div className="flex flex-col">
              <label htmlFor="top-comment-textarea" className="sr-only">Comment message</label>
              <textarea
                id="top-comment-textarea"
                required
                rows={4}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Share your experience or offer clear support. Keep paragraphs brief..."
                className="w-full px-3 py-2 text-sm rounded outline-none resize-y"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-100 border border-red-300 text-red-800 rounded text-xs font-medium">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="submit-comment-btn"
                type="submit"
                disabled={isSubmitting || !newComment.trim()}
                className="accent-btn w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 rounded text-xs font-semibold cursor-pointer"
              >
                {isSubmitting ? "Posting..." : "Publish Comment"}
              </button>
              <VoiceDictationButton
                label="Dictate Comment"
                fullWidthOnMobile
                disabled={isSubmitting}
                onTranscript={(text) =>
                  setNewComment((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text))
                }
                onError={(msg) => setError(msg || null)}
              />
            </div>
          </form>
        </div>
      ) : (
        <div className="forum-card p-8 rounded-lg mt-8 text-center text-sm border border-[#DFE0D2]">
          Please <button onClick={() => setPage("landing")} className="underline font-bold text-[#4A5B44]">login</button> to participate in the conversation.
        </div>
      )}
    </div>
  );
};

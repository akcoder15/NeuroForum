import React, { useState, useEffect } from "react";
import { AccessibilityProvider, useAccessibility } from "./context/AccessibilityContext";
import { Header } from "./components/Header";
import { LandingPage } from "./components/LandingPage";
import { OnboardingPortal } from "./components/OnboardingPortal";
import { CategoryDashboard } from "./components/CategoryDashboard";
import { DiscussionThread } from "./components/DiscussionThread";
import { AccessibilityDashboard } from "./components/AccessibilityDashboard";
import { ChatDashboard } from "./components/ChatDashboard";
import { SignInModal } from "./components/SignInModal";

function ForumApp() {
  const { user, isLoading } = useAccessibility();
  const [page, setPage] = useState<string>("landing");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [isSignInOpen, setIsSignInOpen] = useState(false);

  // Auto-route based on authenticated state on initial boot
  useEffect(() => {
    if (!isLoading) {
      if (user) {
        if (page === "landing") {
          setPage("forum");
        }
      } else {
        setPage("landing");
      }
    }
  }, [user, isLoading]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#F6F5E9] text-[#2B2F23]">
        <div className="w-10 h-10 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mb-4" />
        <span className="font-mono text-xs tracking-widest font-semibold uppercase">
          Preparing Safe Environment...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between transition-colors duration-150">
      <div>
        <Header 
          currentPage={page} 
          setPage={setPage} 
          onSignInClick={() => setIsSignInOpen(true)} 
        />

        <main className="w-full">
          {page === "landing" && <LandingPage setPage={setPage} />}
          {page === "onboarding" && <OnboardingPortal setPage={setPage} />}
          {page === "forum" && (
            <CategoryDashboard 
              setPage={setPage} 
              setSelectedThreadId={setSelectedThreadId} 
            />
          )}
          {page === "discussion" && selectedThreadId && (
            <DiscussionThread 
              threadId={selectedThreadId} 
              setPage={setPage} 
            />
          )}
          {page === "settings" && <AccessibilityDashboard />}
          {page === "chat" && <ChatDashboard />}
        </main>
      </div>

      <SignInModal 
        isOpen={isSignInOpen} 
        onClose={() => setIsSignInOpen(false)} 
        onSuccess={(isNewRegistration) => setPage(isNewRegistration ? "onboarding" : "forum")} 
      />

      {/* Humble literal footer centered cleanly */}
      <footer className="py-6 sm:py-8 border-t soft-border text-center text-xs opacity-70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-2">
          <p className="mb-1">© 2026 NeuroForum. A calm space for everyone.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <a href="#" className="hover:underline py-1">About</a>
            <a href="#" className="hover:underline py-1">Privacy</a>
            <a href="#" className="hover:underline py-1">Community Guidelines</a>
            <a href="#" className="hover:underline py-1">Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AccessibilityProvider>
      <ForumApp />
    </AccessibilityProvider>
  );
}

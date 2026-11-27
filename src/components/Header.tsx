import React from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { Compass, MessageSquare, Settings, LogOut, User as UserIcon, Award } from "lucide-react";

interface HeaderProps {
  currentPage: string;
  setPage: (page: string) => void;
  onSignInClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPage, setPage, onSignInClick }) => {
  const { user, logout } = useAccessibility();

  return (
    <header className="app-header w-full border-b soft-border py-6 px-6 sm:px-10 transition-colors duration-150">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo and Name */}
        <div 
          className="flex items-center space-x-3 cursor-pointer select-none"
          onClick={() => setPage(user ? "forum" : "landing")}
        >
          <div className="w-8 h-8 rounded bg-[#4A5B44] flex items-center justify-center text-white font-serif font-bold text-lg shadow-sm">
            N
          </div>
          <span className="font-serif font-bold text-2xl tracking-tight text-[#4A5B44]">
            NeuroForum
          </span>
        </div>

        {/* Navigation & Profile */}
        <div className="flex items-center space-x-6">
          {user ? (
            <>
              {/* Main App Tabs */}
              <nav className="flex items-center space-x-2">
                <button
                  id="tab-forums"
                  onClick={() => setPage("forum")}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                    currentPage === "forum" || currentPage === "discussion"
                      ? "active-pill"
                      : "inactive-pill"
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>Forums</span>
                </button>

                <button
                  id="tab-chat"
                  onClick={() => setPage("chat")}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                    currentPage === "chat" ? "active-pill" : "inactive-pill"
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Chat Feed</span>
                </button>

                <button
                  id="tab-settings"
                  onClick={() => setPage("settings")}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                    currentPage === "settings" ? "active-pill" : "inactive-pill"
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span>Accessibility</span>
                </button>
              </nav>

              {/* User Bio & Trust Level badge */}
              <div className="flex items-center space-x-3 pl-4 border-l soft-border">
                <div className="flex flex-col text-right hidden sm:flex">
                  <span className="text-xs font-semibold">{user.username}</span>
                  <span className="text-[10px] font-mono opacity-70 flex items-center justify-end">
                    <Award className="w-2.5 h-2.5 mr-0.5" />
                    Trust Lvl {user.trust_level}
                  </span>
                </div>
                
                <button
                  onClick={logout}
                  className="secondary-btn p-1.5 rounded-md flex items-center space-x-1 text-xs"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden md:inline">Logout</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center space-x-3">
              <button
                onClick={onSignInClick || (() => setPage("landing"))}
                className="secondary-btn px-4 py-1.5 rounded-md text-sm font-semibold"
              >
                Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

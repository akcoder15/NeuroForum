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
    <header className="app-header w-full border-b soft-border py-4 px-4 sm:px-6 md:py-5 md:px-5 lg:py-6 lg:px-10 transition-colors duration-150">
      <div className="max-w-7xl mx-auto flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-3 lg:gap-6">
        {/* Logo and Name */}
        <div 
          className="flex items-center space-x-3 cursor-pointer select-none self-start md:self-auto shrink-0"
          onClick={() => setPage(user ? "forum" : "landing")}
        >
          <div className="w-8 h-8 rounded bg-[#4A5B44] flex items-center justify-center text-white font-serif font-bold text-lg shadow-sm shrink-0">
            N
          </div>
          <span className="font-serif font-bold text-xl sm:text-2xl tracking-tight text-[#4A5B44]">
            NeuroForum
          </span>
        </div>

        {/* Navigation & Profile - vertically aligned on mobile, horizontal on md+ */}
        <div className="flex flex-col w-full gap-2.5 md:w-auto md:flex-row md:items-center md:gap-3 lg:gap-6 min-w-0">
          {user ? (
            <>
              {/* Main App Tabs */}
              <nav className="flex flex-col w-full gap-2 md:w-auto md:flex-row md:items-center md:gap-1.5 lg:gap-2">
                <button
                  id="tab-forums"
                  onClick={() => setPage("forum")}
                  className={`flex items-center justify-center md:justify-start space-x-2 md:space-x-1.5 w-full md:w-auto min-h-[44px] md:min-h-0 px-3 md:px-2.5 lg:px-3 py-2.5 md:py-1.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                    currentPage === "forum" || currentPage === "discussion"
                      ? "active-pill"
                      : "inactive-pill"
                  }`}
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>Forums</span>
                </button>

                <button
                  id="tab-chat"
                  onClick={() => setPage("chat")}
                  className={`flex items-center justify-center md:justify-start space-x-2 md:space-x-1.5 w-full md:w-auto min-h-[44px] md:min-h-0 px-3 md:px-2.5 lg:px-3 py-2.5 md:py-1.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                    currentPage === "chat" ? "active-pill" : "inactive-pill"
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span>Chat Feed</span>
                </button>

                <button
                  id="tab-settings"
                  onClick={() => setPage("settings")}
                  className={`flex items-center justify-center md:justify-start space-x-2 md:space-x-1.5 w-full md:w-auto min-h-[44px] md:min-h-0 px-3 md:px-2.5 lg:px-3 py-2.5 md:py-1.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                    currentPage === "settings" ? "active-pill" : "inactive-pill"
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Accessibility</span>
                </button>
              </nav>

              {/* User Bio, Trust Level & Logout */}
              <div className="flex flex-col w-full gap-2 pt-2 border-t md:w-auto md:flex-row md:items-center md:gap-2.5 lg:gap-3 md:pt-0 md:border-t-0 md:pl-3 lg:pl-4 md:border-l soft-border shrink-0">
                <div className="flex items-center justify-between md:flex-col md:items-end md:text-right px-1 md:px-0">
                  <span className="text-xs font-semibold truncate max-w-[160px] md:max-w-[96px] lg:max-w-[160px]">{user.username}</span>
                  <span className="text-[10px] font-mono opacity-70 flex items-center md:justify-end whitespace-nowrap">
                    <Award className="w-2.5 h-2.5 mr-0.5 shrink-0" />
                    Trust Lvl {user.trust_level}
                  </span>
                </div>
                
                <button
                  onClick={logout}
                  className="secondary-btn tablet-logout-btn w-full md:w-auto min-h-[44px] md:min-h-0 px-3 py-2.5 md:p-2 lg:px-2.5 lg:py-1.5 rounded-md flex items-center justify-center space-x-1.5 md:space-x-0 lg:space-x-1 text-sm md:text-xs font-medium cursor-pointer shrink-0"
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="md:hidden lg:inline">Logout</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col w-full gap-2 md:w-auto md:flex-row md:items-center md:gap-3">
              <button
                onClick={onSignInClick || (() => setPage("landing"))}
                className="secondary-btn w-full md:w-auto min-h-[44px] md:min-h-0 px-4 py-2.5 md:py-1.5 rounded-md text-sm font-semibold cursor-pointer"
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

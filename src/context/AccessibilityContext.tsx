import React, { createContext, useContext, useState, useEffect } from "react";
import { User, UserAccessibilitySettings } from "../types";
import { apiUrl } from "../utils/apiUrl";

interface AccessibilityContextProps {
  user: User | null;
  settings: UserAccessibilitySettings;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string, communication_bio: string) => Promise<void>;
  logout: () => Promise<void>;
  updateSettings: (settingsPatch: Partial<UserAccessibilitySettings> & { communication_bio?: string }) => Promise<void>;
}

const defaultSettings: UserAccessibilitySettings = {
  user_id: "",
  theme_mode: "pastel_cream",
  font_style: "system_sans",
  disable_animations: false,
  enable_pagination: true,
  revealed_thread_ids: []
};

const AccessibilityContext = createContext<AccessibilityContextProps | undefined>(undefined);

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<UserAccessibilitySettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fetch current user and settings on mount
  useEffect(() => {
    async function loadMe() {
      try {
        const token = localStorage.getItem("session_token");
        const headers: HeadersInit = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const response = await fetch(apiUrl("/api/me"), { headers });
        if (response.ok) {
          const data = await response.json();
          if (data.user) {
            setUser(data.user);
            setSettings(data.settings);
          } else {
            // Clear local stale token if fetch returned empty user
            localStorage.removeItem("session_token");
          }
        }
      } catch (err) {
        console.error("Failed to fetch authenticated user:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadMe();
  }, []);

  // Sync settings with body classes and attributes
  useEffect(() => {
    const body = document.body;
    
    // Clear existing theme classes
    body.classList.remove("theme-pastel_cream", "theme-dark_charcoal", "theme-high_contrast");
    body.classList.remove("font-system_sans", "font-open_dyslexic", "font-bionic_reading");
    body.classList.remove("motion-disabled");

    // Add current classes
    body.classList.add(`theme-${settings.theme_mode}`);
    body.classList.add(`font-${settings.font_style}`);
    
    if (settings.disable_animations) {
      body.classList.add("motion-disabled");
    }

    // Set dataset attributes for custom CSS targets
    body.setAttribute("data-theme", settings.theme_mode);
    body.setAttribute("data-font", settings.font_style);
    body.setAttribute("data-animations", settings.disable_animations ? "disabled" : "enabled");
  }, [settings]);

  const login = async (username: string, password: string) => {
    try {
      // Force clear previous session token and active user state before authenticating
      localStorage.removeItem("session_token");
      setUser(null);

      const response = await fetch(apiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Login failed");
      }
      if (data.token) {
        localStorage.setItem("session_token", data.token);
      }
      setUser(data.user);
      setSettings(data.settings);
    } finally {
      // Intentionally not setting global isLoading to prevent unmounting forms
    }
  };

  const register = async (username: string, email: string, password: string, communication_bio: string) => {
    try {
      // Force clear previous session token and active user state before authenticating
      localStorage.removeItem("session_token");
      setUser(null);

      const response = await fetch(apiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password, communication_bio })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Registration failed");
      }
      if (data.token) {
        localStorage.setItem("session_token", data.token);
      }
      setUser(data.user);
      setSettings(data.settings);
    } finally {
      // Intentionally not setting global isLoading to prevent unmounting forms
    }
  };

  const logout = async () => {
    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      await fetch(apiUrl("/api/auth/logout"), { method: "POST", headers });
      localStorage.removeItem("session_token");
      setUser(null);
      setSettings(defaultSettings);
    } finally {
      // Intentionally not setting global isLoading to prevent unmounting forms
    }
  };

  const updateSettings = async (settingsPatch: Partial<UserAccessibilitySettings> & { communication_bio?: string }) => {
    if (!user) return;
    // Optimistically apply update immediately so rapid updates (e.g. revealing multiple content warnings) don't clobber local state
    setSettings(prev => {
      const mergedRevealed = settingsPatch.revealed_thread_ids
        ? Array.from(new Set([...(prev.revealed_thread_ids || []), ...settingsPatch.revealed_thread_ids])).slice(-500)
        : prev.revealed_thread_ids;
      return {
        ...prev,
        ...settingsPatch,
        ...(mergedRevealed !== undefined ? { revealed_thread_ids: mergedRevealed } : {})
      };
    });

    try {
      const token = localStorage.getItem("session_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const response = await fetch(apiUrl("/api/user/settings"), {
        method: "PATCH",
        headers,
        body: JSON.stringify(settingsPatch)
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to update settings");
      }
      setSettings(prev => {
        const serverRevealed = Array.isArray(data.settings?.revealed_thread_ids) ? data.settings.revealed_thread_ids : [];
        const localRevealed = Array.isArray(prev.revealed_thread_ids) ? prev.revealed_thread_ids : [];
        const mergedRevealed = Array.from(new Set([...serverRevealed, ...localRevealed])).slice(-500);
        return {
          ...data.settings,
          revealed_thread_ids: mergedRevealed
        };
      });
      setUser(data.user);
    } catch (err) {
      console.error("Error updating settings:", err);
      // Local optimistic update already applied above
      if (settingsPatch.communication_bio !== undefined) {
        setUser(prev => prev ? { ...prev, communication_bio: settingsPatch.communication_bio } : null);
      }
    }
  };

  return (
    <AccessibilityContext.Provider value={{ user, settings, isLoading, login, register, logout, updateSettings }}>
      {children}
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = () => {
  const context = useContext(AccessibilityContext);
  if (context === undefined) {
    throw new Error("useAccessibility must be used within an AccessibilityProvider");
  }
  return context;
};

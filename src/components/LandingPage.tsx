import React, { useState } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { Info, HelpCircle, Eye, EyeOff } from "lucide-react";

export const LandingPage: React.FC<{ setPage: (page: string) => void }> = ({ setPage }) => {
  const { login, register } = useAccessibility();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [communicationBio, setCommunicationBio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username || !password || (isRegister && !email)) {
      setError("Please fill out all required fields.");
      return;
    }

    if (username.length > 30) {
      setError("Username must be 30 characters or less.");
      return;
    }

    setIsLoading(true);
    try {
      if (isRegister) {
        await register(username, email, password, communicationBio);
        // After registration, redirect to Onboarding step-by-step layout!
        setPage("onboarding");
      } else {
        await login(username, password);
        setPage("forum");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during authentication.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-12 transition-colors duration-150">
      {/* Intro section */}
      <div className="text-center mb-8 sm:mb-12">
        <h1 className="font-serif font-bold text-3xl sm:text-4xl md:text-5xl tracking-tight mb-3 sm:mb-4 text-[#4A5B44] leading-tight">
          Welcome to NeuroForum
        </h1>
        <p className="text-base sm:text-lg max-w-2xl mx-auto opacity-95">
          A calm, sensory-friendly community space designed specifically for neurodivergent individuals. 
          No notifications, no loud clutter, and complete layout personalization.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12 items-start">
        {/* Core Description - Bulleted info list */}
        <div className="forum-card p-5 sm:p-8 rounded-xl shadow-sm space-y-5 sm:space-y-6">
          <h2 className="font-serif font-bold text-xl sm:text-2xl flex items-center gap-2 text-[#4A5B44]">
            <Info className="w-5 h-5 text-[#4A5B44] shrink-0" />
            Designed For Your Comfort
          </h2>
          
          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4A5B44] mt-2 flex-shrink-0" />
              <div>
                <strong className="block font-semibold text-[#2B2F23]">Zero Alerts, Total Quiet</strong>
                <span className="text-sm opacity-90">No notification badges, popups, sound triggers, or alerts. You control when you read.</span>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4A5B44] mt-2 flex-shrink-0" />
              <div>
                <strong className="block font-semibold text-[#2B2F23]">Custom Sensory Palettes</strong>
                <span className="text-sm opacity-90">Switch between Pastel Cream, Charcoal Dark, or High Contrast layouts.</span>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4A5B44] mt-2 flex-shrink-0" />
              <div>
                <strong className="block font-semibold text-[#2B2F23]">Dyslexia & Bionic Font Support</strong>
                <span className="text-sm opacity-90">Render text using system fonts, OpenDyslexic typeface, or our Bionic Reading focus assistant.</span>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4A5B44] mt-2 flex-shrink-0" />
              <div>
                <strong className="block font-semibold text-[#2B2F23]">Content Shields & GIF Controls</strong>
                <span className="text-sm opacity-90">Triggers content warning blocks for blurred posts, and automatically freezes animated GIFs.</span>
              </div>
            </li>
          </ul>

          <div className="p-4 bg-[#4A5B44]/10 border border-[#4A5B44]/20 rounded-lg flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-[#4A5B44] mt-0.5 flex-shrink-0" />
            <p className="text-xs leading-relaxed mb-0 text-[#2B2F23]">
              New here? Fill in the form to register, and you will be taken immediately to the <strong>Onboarding Portal</strong> to tailor the forum to your specific sensory needs before seeing any public discussions.
            </p>
          </div>
        </div>

        {/* Authentication Form Block */}
        <div className="forum-card p-5 sm:p-8 rounded-xl shadow-sm">
          <h2 className="font-serif font-bold text-xl sm:text-2xl mb-5 sm:mb-6 text-[#4A5B44]">
            {isRegister ? "Create Account" : "Access Community"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div className="flex flex-col">
              <label htmlFor="username-input" className="text-sm font-semibold mb-1 text-left">
                Username <span className="opacity-70">(Max 30 characters)</span>
              </label>
              <input
                id="username-input"
                type="text"
                maxLength={30}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. Taylor"
                required
                className="w-full px-3 py-2 rounded-md font-sans text-sm outline-none"
              />
            </div>

            {/* Email (Registration only) */}
            {isRegister && (
              <div className="flex flex-col">
                <label htmlFor="email-input" className="text-sm font-semibold mb-1 text-left">
                  Email Address
                </label>
                <input
                  id="email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. taylor@example.com"
                  required
                  className="w-full px-3 py-2 rounded-md font-sans text-sm outline-none"
                />
              </div>
            )}

            {/* Password */}
            <div className="flex flex-col">
              <label htmlFor="password-input" className="text-sm font-semibold mb-1 text-left">
                Password
              </label>
              <div className="relative">
                <input
                  id="password-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter secure password"
                  required
                  className="w-full px-3 py-2.5 sm:py-2 pr-11 rounded-md font-sans text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Communication style bio (Registration only) */}
            {isRegister && (
              <div className="flex flex-col">
                <label htmlFor="bio-input" className="text-sm font-semibold mb-1 text-left">
                  Communication Style Bio <span className="text-xs font-normal opacity-75">(Optional)</span>
                </label>
                <textarea
                  id="bio-input"
                  rows={2}
                  value={communicationBio}
                  onChange={(e) => setCommunicationBio(e.target.value)}
                  placeholder="e.g. I prefer direct questions, no metaphors, and appreciate clear summaries."
                  className="w-full px-3 py-2 rounded-md font-sans text-sm outline-none resize-none"
                />
              </div>
            )}

            {/* Error Message UX */}
            {error && (
              <div id="auth-error" className="p-3 bg-red-500/10 border border-red-500/20 rounded text-red-600 dark:text-red-400 text-sm font-semibold text-left" role="alert">
                {error}
              </div>
            )}

            {/* Submit Actions */}
            <button
              id="submit-auth-btn"
              type="submit"
              disabled={isLoading}
              className="accent-btn w-full min-h-[44px] py-2.5 rounded-md font-semibold text-sm transition duration-150 flex items-center justify-center cursor-pointer"
            >
              {isLoading ? (isRegister ? "Registering..." : "Signing In...") : (isRegister ? "Create Account & Customize" : "Sign In")}
            </button>
          </form>

          {/* Form Toggle Link */}
          <div className="mt-5 sm:mt-6 text-center text-sm">
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="underline font-medium hover:opacity-80 py-2 px-2 cursor-pointer"
            >
              {isRegister ? "Already have an account? Sign In" : "Need an account? Create one"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

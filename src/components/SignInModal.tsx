import React, { useState } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { X, Eye, EyeOff, Info, HelpCircle } from "lucide-react";

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (isNewRegistration: boolean) => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { login, register } = useAccessibility();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [communicationBio, setCommunicationBio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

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
        onSuccess(true);
        onClose();
      } else {
        await login(username, password);
        onSuccess(false);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during authentication.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      {/* Modal Card */}
      <div 
        className="forum-card w-full max-w-md p-5 sm:p-8 rounded-xl shadow-lg relative border border-[#DFE0D2] overflow-y-auto max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/5 opacity-70 hover:opacity-100 transition cursor-pointer"
          aria-label="Close popup"
        >
          <X className="w-5 h-5 text-[#4A5B44]" />
        </button>

        {/* Modal Header */}
        <div className="mb-6 text-center">
          <div className="w-12 h-12 rounded bg-[#4A5B44] flex items-center justify-center text-white font-serif font-bold text-2xl mx-auto mb-3 shadow-sm">
            N
          </div>
          <h2 className="font-serif font-bold text-2xl text-[#4A5B44]">
            {isRegister ? "Create Account" : "Access Community"}
          </h2>
          <p className="text-xs opacity-80 mt-1">
            {isRegister ? "Join our sensory-friendly safe space" : "Sign in to join the conversation"}
          </p>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username */}
          <div className="flex flex-col">
            <label htmlFor="modal-username-input" className="text-xs font-semibold mb-1 text-left">
              Username <span className="opacity-70">(Max 30 chars)</span>
            </label>
            <input
              id="modal-username-input"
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
              <label htmlFor="modal-email-input" className="text-xs font-semibold mb-1 text-left">
                Email Address
              </label>
              <input
                id="modal-email-input"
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
            <label htmlFor="modal-password-input" className="text-xs font-semibold mb-1 text-left">
              Password
            </label>
            <div className="relative">
              <input
                id="modal-password-input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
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
              <label htmlFor="modal-bio-input" className="text-xs font-semibold mb-1 text-left">
                Communication Style Bio <span className="text-[10px] font-normal opacity-75">(Optional)</span>
              </label>
              <textarea
                id="modal-bio-input"
                rows={2}
                value={communicationBio}
                onChange={(e) => setCommunicationBio(e.target.value)}
                placeholder="e.g. I prefer direct questions, no metaphors."
                className="w-full px-3 py-2 rounded-md font-sans text-xs outline-none resize-none"
              />
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded text-red-600 dark:text-red-400 text-xs font-semibold text-left" role="alert">
              {error}
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoading}
            className="accent-btn w-full min-h-[44px] py-2.5 rounded-md font-semibold text-sm transition duration-150 flex items-center justify-center cursor-pointer"
          >
            {isLoading ? (isRegister ? "Registering..." : "Signing In...") : (isRegister ? "Create Account" : "Sign In")}
          </button>
        </form>

        {/* Modal Onboarding Help note */}
        {isRegister && (
          <div className="mt-4 p-3 bg-[#4A5B44]/10 border border-[#4A5B44]/20 rounded-lg flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#4A5B44] mt-0.5 flex-shrink-0" />
            <p className="text-[10px] leading-relaxed mb-0 text-[#2B2F23]">
              After registration, you'll customize the layout inside the onboarding portal before viewing the threads.
            </p>
          </div>
        )}

        {/* Modal Form Toggle */}
        <div className="mt-6 text-center text-xs border-t soft-border pt-4">
          <button
            onClick={() => {
              setIsRegister(!isRegister);
              setError(null);
            }}
            className="underline font-medium hover:opacity-80 text-[#4A5B44]"
          >
            {isRegister ? "Already have an account? Sign In" : "Need an account? Create one"}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { Sliders, Type, Layout, Eye, HelpCircle, Save, CheckCircle2 } from "lucide-react";

export const AccessibilityDashboard: React.FC = () => {
  const { user, settings, updateSettings } = useAccessibility();
  const [themeMode, setThemeMode] = useState(settings.theme_mode);
  const [fontStyle, setFontStyle] = useState(settings.font_style);
  const [disableAnimations, setDisableAnimations] = useState(settings.disable_animations);
  const [enablePagination, setEnablePagination] = useState(settings.enable_pagination);
  const [communicationBio, setCommunicationBio] = useState(user?.communication_bio || "");
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Dynamic sandbox text to see how things look
  const sandboxText = "Adjusting font styles and color palettes should feel fluid. When Bionic Reading is activated, the first letters of each word become bolded instantly, anchoring focus and optimizing reading velocity.";

  const handleApplyChanges = async (mode: typeof themeMode, font: typeof fontStyle, animations: boolean, pagination: boolean) => {
    // Sync with global layout context immediately so CSS updates live on click
    await updateSettings({
      theme_mode: mode,
      font_style: font,
      disable_animations: animations,
      enable_pagination: pagination
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setShowSuccess(false);

    try {
      await updateSettings({
        theme_mode: themeMode,
        font_style: fontStyle,
        disable_animations: disableAnimations,
        enable_pagination: enablePagination,
        communication_bio: communicationBio
      });
      setShowSuccess(true);
      // Remove success alert after some time smoothly
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 sm:py-8 text-left transition-colors duration-150">
      <div className="mb-6 sm:mb-8 border-b soft-border pb-5 sm:pb-6">
        <h1 className="font-serif font-bold text-2xl sm:text-3xl md:text-4xl tracking-tight mb-2 flex items-center gap-2 text-[#4A5B44]">
          <Sliders className="w-6 h-6 sm:w-8 sm:h-8 text-[#4A5B44] shrink-0" />
          Accessibility Dashboard
        </h1>
        <p className="opacity-90 text-sm">
          Tailor your viewing, motion, and interaction settings. Settings are saved securely to your account database to stay consistent across devices.
        </p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-start">
        {/* Settings options (Left panel) */}
        <div className="md:col-span-6 space-y-6">
          <div className="forum-card p-5 sm:p-6 rounded-lg space-y-6 border border-[#DFE0D2] shadow-sm">
            <h2 className="font-serif font-bold text-xl flex items-center gap-2 border-b soft-border pb-2.5 text-[#4A5B44]">
              <Type className="w-5 h-5 text-[#4A5B44]" />
              Visual controls
            </h2>

            {/* 1. Theme Selection */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Color Palette</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setThemeMode("pastel_cream");
                    handleApplyChanges("pastel_cream", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "pastel_cream" ? "border-[#4A5B44] bg-[#4A5B44]/10 text-emerald-950 font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">Pastel Cream (Default)</span>
                    <span className="text-[10px] opacity-80">Soft off-white canvas, calming sage accents</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setThemeMode("dark_charcoal");
                    handleApplyChanges("dark_charcoal", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "dark_charcoal" ? "border-[#4A5B44] bg-[#4A5B44]/10 text-slate-100 font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">Charcoal Dark</span>
                    <span className="text-[10px] opacity-80">Olive dark charcoal, gentle in low lighting</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setThemeMode("high_contrast");
                    handleApplyChanges("high_contrast", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "high_contrast" ? "border-black bg-black text-white font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">High Contrast</span>
                    <span className="text-[10px] opacity-80">Solid black on white background, high contrast lines</span>
                  </div>
                </button>
              </div>
            </div>

            {/* 2. Font Style Selection */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Font Families</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFontStyle("system_sans");
                    handleApplyChanges(themeMode, "system_sans", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between ${
                    fontStyle === "system_sans" ? "border-[#4A5B44] bg-[#4A5B44]/10 font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <span>System Sans (Clean Inter)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFontStyle("open_dyslexic");
                    handleApplyChanges(themeMode, "open_dyslexic", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between ${
                    fontStyle === "open_dyslexic" ? "border-[#4A5B44] bg-[#4A5B44]/10 font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                  style={{ fontFamily: "OpenDyslexic" }}
                >
                  <span>OpenDyslexic Font Stack</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFontStyle("bionic_reading");
                    handleApplyChanges(themeMode, "bionic_reading", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between ${
                    fontStyle === "bionic_reading" ? "border-[#4A5B44] bg-[#4A5B44]/10 font-bold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <span>Bionic Reading Focus (Bold Slices)</span>
                </button>
              </div>
            </div>

            {/* 3. Animation Controls */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Motion Controls</label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/30 p-3 sm:p-2.5 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-xs">
                  <span className="block font-semibold">Suppress All Animations</span>
                  <span className="opacity-80">Stops motion and transition flashing</span>
                </div>
                <input
                  id="suppress-animations-checkbox"
                  type="checkbox"
                  checked={disableAnimations}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setDisableAnimations(val);
                    handleApplyChanges(themeMode, fontStyle, val, enablePagination);
                  }}
                  className="w-5 h-5 sm:w-4 sm:h-4 shrink-0 rounded text-[#4A5B44] cursor-pointer"
                />
              </div>
            </div>

            {/* 4. Pagination */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Layout Page Dividers</label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/30 p-3 sm:p-2.5 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-xs">
                  <span className="block font-semibold">Enable Hard Numbered Pages</span>
                  <span className="opacity-80">Disables long scroll feeds to prevent fatigue</span>
                </div>
                <input
                  id="enable-pagination-checkbox"
                  type="checkbox"
                  checked={enablePagination}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setEnablePagination(val);
                    handleApplyChanges(themeMode, fontStyle, disableAnimations, val);
                  }}
                  className="w-5 h-5 sm:w-4 sm:h-4 shrink-0 rounded text-[#4A5B44] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Preview Sandbox & Bio Edit (Right panel) */}
        <div className="md:col-span-6 space-y-6 text-left">
          {/* Real-time Sandbox */}
          <div className="forum-card p-5 sm:p-6 rounded-lg min-h-[180px] flex flex-col justify-between border border-[#DFE0D2] shadow-sm">
            <div className="space-y-3">
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
                <h3 className="font-serif font-bold text-xl leading-tight text-[#4A5B44]">
                  Preview Headings Layout
                </h3>
                <span className="self-start sm:self-auto shrink-0 text-[9px] font-mono opacity-70 bg-[#4A5B44]/10 text-[#4A5B44] px-2.5 py-1 rounded font-bold uppercase tracking-wider">
                  Real-time Preview Sandbox
                </span>
              </div>
              <p className="text-xs leading-relaxed max-w-[65ch]">
                {fontStyle === "bionic_reading" ? (
                  <>
                    {sandboxText.split(" ").map((word, i) => {
                      const len = Math.max(1, Math.ceil(word.length * 0.4));
                      const b = word.substring(0, len);
                      const n = word.substring(len);
                      return (
                        <span key={i} className="mr-1">
                          <strong>{b}</strong>{n}
                        </span>
                      );
                    })}
                  </>
                ) : (
                  sandboxText
                )}
              </p>
            </div>
          </div>

          {/* User communication bio block */}
          <div className="forum-card p-5 sm:p-6 rounded-lg space-y-4 border border-[#DFE0D2] shadow-sm">
            <h2 className="font-serif font-bold text-xl flex items-center gap-2 border-b soft-border pb-2 text-[#4A5B44]">
              <Layout className="w-5 h-5 text-[#4A5B44]" />
              Communication Bio
            </h2>
            <div className="flex flex-col">
              <label htmlFor="pref-bio" className="text-xs font-semibold mb-1">
                Tell others how you prefer to communicate:
              </label>
              <textarea
                id="pref-bio"
                rows={3}
                value={communicationBio}
                onChange={(e) => setCommunicationBio(e.target.value)}
                placeholder="e.g. I prefer direct questions, bullet-points, and plain text. Avoid abstract sarcasm if possible."
                className="w-full px-3 py-2 text-xs rounded outline-none resize-none"
              />
              <span className="text-[10px] opacity-70 mt-1.5 leading-normal">
                This description will appear directly inside any posts you make, allowing other community members to adapt their writing style to your needs.
              </span>
            </div>
          </div>

          {/* Form alert and save trigger */}
          <div className="space-y-4">
            {showSuccess && (
              <div className="p-3 bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 rounded text-xs font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#4A5B44]" />
                <span>Preferences saved successfully to database profile!</span>
              </div>
            )}

            <button
              id="save-accessibility-btn"
              type="submit"
              disabled={isSaving}
              className="accent-btn w-full py-3 rounded-lg font-semibold text-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? "Saving Preferences..." : "Save Settings Permanently"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

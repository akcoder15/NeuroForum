import React, { useState } from "react";
import { useAccessibility } from "../context/AccessibilityContext";
import { renderBionicReading } from "../utils/bionic";
import { Eye, CheckCircle, Sliders, Type, RefreshCw, ZapOff } from "lucide-react";

export const OnboardingPortal: React.FC<{ setPage: (page: string) => void }> = ({ setPage }) => {
  const { user, settings, updateSettings } = useAccessibility();
  const [themeMode, setThemeMode] = useState(settings.theme_mode);
  const [fontStyle, setFontStyle] = useState(settings.font_style);
  const [disableAnimations, setDisableAnimations] = useState(settings.disable_animations);
  const [enablePagination, setEnablePagination] = useState(settings.enable_pagination);
  const [isSaving, setIsSaving] = useState(false);

  // Sample placeholder text to let users see how different configurations look in real-time!
  const sampleParagraph1 = "Finding focus can be difficult when environments are noisy or crowded. Here on NeuroForum, you can adjust the letters, spacing, colors, and layouts to make reading a relaxing, focused activity.";
  const sampleParagraph2 = "Notice how Bionic Reading highlights the first few characters of each word. This supports smooth visual tracking and keeps your attention anchored as your eyes flow down the page.";

  const handleApplyChanges = async (mode: typeof themeMode, font: typeof fontStyle, animations: boolean, pagination: boolean) => {
    // Dynamically update the context local state immediately so body classes apply
    await updateSettings({
      theme_mode: mode,
      font_style: font,
      disable_animations: animations,
      enable_pagination: pagination
    });
  };

  const handleSaveAndEnter = async () => {
    setIsSaving(true);
    try {
      await updateSettings({
        theme_mode: themeMode,
        font_style: fontStyle,
        disable_animations: disableAnimations,
        enable_pagination: enablePagination
      });
      // Redirect to public spaces
      setPage("forum");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 sm:py-8 transition-colors duration-150">
      {/* Portal Header */}
      <div className="mb-6 sm:mb-8 border-b soft-border pb-5 sm:pb-6 text-left">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
          Step 1 of 1: Personalize Your Space
        </span>
        <h1 className="font-sans font-bold text-2xl sm:text-3xl tracking-tight mt-1">
          Welcome to Your Onboarding Portal, {user?.username || "Friend"}!
        </h1>
        <p className="opacity-90 text-sm mt-2">
          Before entering the public discussion space, please customize your visual, typographic, and interactive settings below. 
          Use the preview box to find what feels most comfortable for your eyes and brain.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-start">
        {/* Settings Control Panel (Left column) */}
        <div className="md:col-span-5 space-y-6">
          <div className="forum-card p-5 sm:p-6 rounded-lg space-y-6 text-left">
            <h2 className="font-sans font-bold text-lg flex items-center gap-2 border-b soft-border pb-3">
              <Sliders className="w-5 h-5 text-emerald-700" />
              Settings Panel
            </h2>

            {/* 1. Theme Selection */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Color Palette</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    setThemeMode("pastel_cream");
                    handleApplyChanges("pastel_cream", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "pastel_cream" ? "border-emerald-700 bg-emerald-700/10 text-emerald-950 font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">Pastel Cream (Default)</span>
                    <span className="text-[10px] opacity-80">Soft off-white, calm sage accents</span>
                  </div>
                  {themeMode === "pastel_cream" && <CheckCircle className="w-4 h-4 text-emerald-700" />}
                </button>

                <button
                  onClick={() => {
                    setThemeMode("dark_charcoal");
                    handleApplyChanges("dark_charcoal", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "dark_charcoal" ? "border-emerald-500 bg-emerald-500/10 text-slate-100 font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">Charcoal Dark</span>
                    <span className="text-[10px] opacity-80">Muted olive-charcoal, easy on the eyes</span>
                  </div>
                  {themeMode === "dark_charcoal" && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                </button>

                <button
                  onClick={() => {
                    setThemeMode("high_contrast");
                    handleApplyChanges("high_contrast", fontStyle, disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded border text-xs font-medium flex items-center justify-between ${
                    themeMode === "high_contrast" ? "border-black bg-black text-white font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <div>
                    <span className="block font-semibold">High Contrast</span>
                    <span className="text-[10px] opacity-80">Solid black and white, extreme legibility</span>
                  </div>
                  {themeMode === "high_contrast" && <CheckCircle className="w-4 h-4 text-white" />}
                </button>
              </div>
            </div>

            {/* 2. Font Style Selection */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Typography & Layout</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    setFontStyle("system_sans");
                    handleApplyChanges(themeMode, "system_sans", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between ${
                    fontStyle === "system_sans" ? "border-emerald-700 bg-emerald-700/10 font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <span>System Sans (Clean Inter)</span>
                  {fontStyle === "system_sans" && <CheckCircle className="w-4 h-4 text-emerald-700" />}
                </button>

                <button
                  onClick={() => {
                    setFontStyle("open_dyslexic");
                    handleApplyChanges(themeMode, "open_dyslexic", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between font-serif ${
                    fontStyle === "open_dyslexic" ? "border-emerald-700 bg-emerald-700/10 font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                  style={{ fontFamily: "OpenDyslexic" }}
                >
                  <span>OpenDyslexic Font</span>
                  {fontStyle === "open_dyslexic" && <CheckCircle className="w-4 h-4 text-emerald-700" />}
                </button>

                <button
                  onClick={() => {
                    setFontStyle("bionic_reading");
                    handleApplyChanges(themeMode, "bionic_reading", disableAnimations, enablePagination);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border text-xs flex items-center justify-between ${
                    fontStyle === "bionic_reading" ? "border-emerald-700 bg-emerald-700/10 font-semibold" : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <span><strong>Bio</strong>nic Reading Focus</span>
                  {fontStyle === "bionic_reading" && <CheckCircle className="w-4 h-4 text-emerald-700" />}
                </button>
              </div>
            </div>

            {/* 3. Animation Controls */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Motion & Animations</label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/30 p-3 sm:p-2.5 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-xs">
                  <span className="block font-semibold">Total Motion Suppressor</span>
                  <span className="opacity-80">Forces immediate, instant layout updates</span>
                </div>
                <input
                  id="suppress-animations-toggle"
                  type="checkbox"
                  checked={disableAnimations}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDisableAnimations(checked);
                    handleApplyChanges(themeMode, fontStyle, checked, enablePagination);
                  }}
                  className="w-5 h-5 sm:w-4 sm:h-4 shrink-0 rounded border-slate-300 text-emerald-700"
                />
              </div>
            </div>

            {/* 4. Pagination Settings */}
            <div className="space-y-2">
              <label className="text-sm font-semibold block">Navigation Strategy</label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/30 p-3 sm:p-2.5 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-xs">
                  <span className="block font-semibold">Enable Page Splits</span>
                  <span className="opacity-80">Breaks threads into small pages of 5 items</span>
                </div>
                <input
                  id="enable-pagination-toggle"
                  type="checkbox"
                  checked={enablePagination}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEnablePagination(checked);
                    handleApplyChanges(themeMode, fontStyle, disableAnimations, checked);
                  }}
                  className="w-5 h-5 sm:w-4 sm:h-4 shrink-0 rounded border-slate-300 text-emerald-700"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Interactive Preview Sandbox (Right column) */}
        <div className="md:col-span-7 space-y-4">
          <div className="forum-card p-5 sm:p-8 rounded-lg md:min-h-[400px] flex flex-col justify-between text-left transition-all">
            <div className="space-y-5 sm:space-y-6">
              {/* Breadcrumbs + Live Sensory Preview pill */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="text-xs font-mono opacity-70 break-words">
                  Home &gt; Forums &gt; Creative Ideas &gt; Share your "Small Win"
                </div>
                <div className="self-start sm:self-auto shrink-0 text-[10px] font-mono opacity-60 flex items-center gap-1 bg-black/5 dark:bg-white/5 px-2.5 py-1 rounded">
                  <Eye className="w-3.5 h-3.5" />
                  Live Sensory Preview
                </div>
              </div>

              {/* Sample Thread Header */}
              <h3 className="font-sans font-bold text-2xl tracking-tight leading-snug">
                {fontStyle === "bionic_reading" ? (
                  <>
                    {renderBionicReading("Designing quiet workspaces for sensory regulation")}
                  </>
                ) : (
                  "Designing quiet workspaces for sensory regulation"
                )}
              </h3>

              {/* Author badge layout */}
              <div className="flex items-center space-x-2 text-xs">
                <div className="w-6 h-6 rounded-full bg-emerald-700/20 text-emerald-700 flex items-center justify-center font-bold text-[10px]">
                  TR
                </div>
                <div>
                  <span className="font-semibold">Taylor Reed</span>
                  <span className="opacity-70 mx-1.5">•</span>
                  <span className="opacity-70">Posted 2h ago</span>
                </div>
              </div>

              {/* Sample Paragraph 1 (with Bionic formatting if selected) */}
              <p className="text-sm leading-relaxed max-w-[65ch]">
                {fontStyle === "bionic_reading" ? (
                  renderBionicReading(sampleParagraph1)
                ) : (
                  sampleParagraph1
                )}
              </p>

              {/* Sample Paragraph 2 (with Bionic formatting if selected) */}
              <p className="text-sm leading-relaxed max-w-[65ch]">
                {fontStyle === "bionic_reading" ? (
                  renderBionicReading(sampleParagraph2)
                ) : (
                  sampleParagraph2
                )}
              </p>
            </div>

            {/* Pagination Controls Example */}
            {enablePagination && (
              <div className="border-t soft-border pt-4 flex flex-wrap items-center justify-center gap-2 mt-6">
                <button className="secondary-btn text-xs px-2.5 py-1 rounded opacity-50 cursor-not-allowed">
                  Previous
                </button>
                <button className="accent-btn text-xs px-2.5 py-1 rounded">
                  1
                </button>
                <button className="secondary-btn text-xs px-2.5 py-1 rounded">
                  2
                </button>
                <button className="secondary-btn text-xs px-2.5 py-1 rounded">
                  Next Page
                </button>
              </div>
            )}
          </div>

          {/* Core Entry Button */}
          <button
            id="onboarding-save-btn"
            onClick={handleSaveAndEnter}
            disabled={isSaving}
            className="accent-btn w-full py-3 rounded-lg font-semibold text-base shadow-sm hover:opacity-90 transition cursor-pointer flex items-center justify-center space-x-2"
          >
            {isSaving ? (
              <span>Saving Preferences...</span>
            ) : (
              <>
                <CheckCircle className="w-5 h-5" />
                <span>Save Settings & Enter Forum</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

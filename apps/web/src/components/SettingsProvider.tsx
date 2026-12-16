"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AppPreferences, SavedFocusState } from "@/lib/types";

const PREFS_KEY = "test_me_preferences_v1";
const FOCUS_KEY = "test_me_last_focus_v1";

const DEFAULT_PREFS: AppPreferences = {
  reducedMotion: false,
  highContrast: false,
  audioOnlyDefault: false,
  qualityTier: "auto",
};

interface SettingsContextValue {
  prefs: AppPreferences;
  updatePrefs: (patch: Partial<AppPreferences>) => void;
  savedFocus: SavedFocusState | null;
  saveFocus: (focus: SavedFocusState) => void;
  clearSavedFocus: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFS);
  const [savedFocus, setSavedFocus] = useState<SavedFocusState | null>(null);

  useEffect(() => {
    try {
      const rawPrefs = localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Partial<AppPreferences>;
        setPrefs((prev) => ({ ...prev, ...parsed }));
      }
      const rawFocus = localStorage.getItem(FOCUS_KEY);
      if (rawFocus) {
        setSavedFocus(JSON.parse(rawFocus) as SavedFocusState);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.reducedMotion = String(prefs.reducedMotion);
    document.documentElement.dataset.highContrast = String(prefs.highContrast);
  }, [prefs.reducedMotion, prefs.highContrast]);

  const updatePrefs = (patch: Partial<AppPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const saveFocus = (focus: SavedFocusState) => {
    setSavedFocus(focus);
    try {
      localStorage.setItem(FOCUS_KEY, JSON.stringify(focus));
    } catch {
      // Ignore storage failures
    }
  };

  const clearSavedFocus = () => {
    setSavedFocus(null);
    try {
      localStorage.removeItem(FOCUS_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <SettingsContext.Provider
      value={{ prefs, updatePrefs, savedFocus, saveFocus, clearSavedFocus }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useAppSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useAppSettings must be used inside SettingsProvider");
  }
  return ctx;
}

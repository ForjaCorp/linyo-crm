import { useAuth } from "@/context/auth-context";
import { useCallback, useEffect, useState } from "react";

export interface LocalSettings {
  sendOnEnter: boolean;
  defaultFilter: "open" | "mine" | "archived";
  messageSound: boolean;
  pushNotifications: boolean;
}

export const DEFAULT_SETTINGS: LocalSettings = {
  sendOnEnter: true,
  defaultFilter: "open",
  messageSound: true,
  pushNotifications: false,
};

// Play a clean notification chime using the Web Audio API (completely client-side)
export function playNotificationSound() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const context = new AudioCtx();
    const osc = context.createOscillator();
    const gain = context.createGain();

    osc.type = "sine";
    // Double beep: D5 to A5
    osc.frequency.setValueAtTime(587.33, context.currentTime);
    osc.frequency.setValueAtTime(880.0, context.currentTime + 0.08);

    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(context.destination);

    osc.start();
    osc.stop(context.currentTime + 0.35);
  } catch (err) {
    console.warn(
      "Audio playback failed (typically blocked by browser autoplay policy until user gesture):",
      err,
    );
  }
}

export function useLocalSettings() {
  const { user, activeWorkspace } = useAuth();
  const [settings, setSettings] = useState<LocalSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  const getPrefix = useCallback(() => {
    if (!user || !activeWorkspace) return "";
    return `linyo:settings:${user.id}:${activeWorkspace.id}:`;
  }, [user, activeWorkspace]);

  // Load settings on mount or when user/workspace changes
  useEffect(() => {
    const prefix = getPrefix();
    if (!prefix) return;

    const getSaved = <K extends keyof LocalSettings>(key: K): LocalSettings[K] => {
      const saved = localStorage.getItem(prefix + key);
      if (saved !== null) {
        try {
          return JSON.parse(saved) as LocalSettings[K];
        } catch {}
      }
      return DEFAULT_SETTINGS[key];
    };

    const loadedSettings: LocalSettings = {
      sendOnEnter: getSaved("sendOnEnter"),
      defaultFilter: getSaved("defaultFilter"),
      messageSound: getSaved("messageSound"),
      pushNotifications: getSaved("pushNotifications"),
    };

    setSettings(loadedSettings);
    setIsLoaded(true);
  }, [getPrefix]);

  // Save specific setting
  const updateSetting = useCallback(
    <K extends keyof LocalSettings>(key: K, value: LocalSettings[K]) => {
      const prefix = getPrefix();
      if (!prefix) return;

      try {
        localStorage.setItem(prefix + key, JSON.stringify(value));
        setSettings((prev) => ({ ...prev, [key]: value }));
      } catch (err) {
        console.error("Failed to save local setting:", err);
      }
    },
    [getPrefix],
  );

  return {
    settings,
    updateSetting,
    isLoaded,
    playNotificationSound,
  };
}

import { useEffect, useState } from "react";
import { connectToBackground } from "@infrastructure/chrome/messaging.ts";
import {
  DEFAULT_SETTINGS,
  type UserSettings,
} from "@domain/types.ts";
import type { SettingsResponseMessage } from "@shared/messages.ts";

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [port, setPort] = useState<chrome.runtime.Port | null>(null);

  useEffect(() => {
    const p = connectToBackground();
    setPort(p);

    p.onMessage.addListener((msg: unknown) => {
      const message = msg as SettingsResponseMessage;
      if (message.type === "SETTINGS_RESPONSE") {
        setSettings(message.payload);
      }
    });

    p.postMessage({ type: "GET_SETTINGS" });

    return () => p.disconnect();
  }, []);

  const updateSettings = (updated: UserSettings) => {
    setSettings(updated);
    port?.postMessage({ type: "SAVE_SETTINGS", payload: updated });
  };

  return { settings, updateSettings };
}

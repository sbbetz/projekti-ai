import { DEFAULT_SETTINGS, type UserSettings } from "@domain/types.ts";

const SETTINGS_KEY = "arbscout_settings";

export async function loadSettings(): Promise<UserSettings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  if (result[SETTINGS_KEY]) {
    return { ...DEFAULT_SETTINGS, ...result[SETTINGS_KEY] };
  }
  return DEFAULT_SETTINGS;
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

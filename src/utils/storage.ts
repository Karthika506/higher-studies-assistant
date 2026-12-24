const LEGACY_DB_STORAGE_KEY = 'hsa_workspace_db_v1';
const LEGACY_CHAT_STORAGE_KEY_PREFIX = 'hsa_chat_history_v1_';
const THEME_STORAGE_KEY = 'hsa_theme_v1';

/**
 * Removes any legacy persisted workspace or chat history keys so that:
 * - Workspace data always comes from the Python SQLite backend
 * - Every login, refresh, or server restart starts with a brand-new empty chat session
 */
export function clearLegacyChatStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_DB_STORAGE_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(LEGACY_CHAT_STORAGE_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

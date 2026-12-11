import { DEFAULT_SETTINGS } from './data';
import type { GameSettings, SaveGameData } from './types';

const DB_NAME = 'oceancraft_db_v1';
const DB_VERSION = 2;
const STORE_SAVES = 'saves';
const STORE_SOUNDS = 'custom_sounds';
const SETTINGS_KEY = 'oceancraft_settings_v1';
const FALLBACK_SAVE_PREFIX = 'oceancraft_save_v1_';

export interface StoredCustomSound {
  key: string;
  fileName: string;
  mimeType: string;
  data: ArrayBuffer;
  updatedAt: number;
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES);
        }
        if (!db.objectStoreNames.contains(STORE_SOUNDS)) {
          db.createObjectStore(STORE_SOUNDS);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWorldState(slotKey: string, data: SaveGameData): Promise<boolean> {
  try {
    const db = await openDB();
    if (db) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).put(data, slotKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    }
  } catch {
    // Fall through to localStorage
  }
  try {
    localStorage.setItem(FALLBACK_SAVE_PREFIX + slotKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export async function loadWorldState(slotKey: string): Promise<SaveGameData | null> {
  try {
    const db = await openDB();
    if (db) {
      const result = await new Promise<SaveGameData | null>((resolve) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const req = tx.objectStore(STORE_SAVES).get(slotKey);
        req.onsuccess = () => resolve((req.result as SaveGameData) ?? null);
        req.onerror = () => resolve(null);
      });
      db.close();
      if (result) return result;
    }
  } catch {
    // Fall through
  }
  try {
    const raw = localStorage.getItem(FALLBACK_SAVE_PREFIX + slotKey);
    if (!raw) return null;
    return JSON.parse(raw) as SaveGameData;
  } catch {
    return null;
  }
}

export async function loadMostRecentWorldState(): Promise<SaveGameData | null> {
  const [survival, sandbox] = await Promise.all([
    loadWorldState('survival'),
    loadWorldState('sandbox'),
  ]);
  const validSurvival = survival && survival.blocks && survival.blocks.length > 0 ? survival : null;
  const validSandbox = sandbox && sandbox.blocks && sandbox.blocks.length > 0 ? sandbox : null;
  if (validSurvival && validSandbox) {
    return (validSandbox.savedAt || 0) > (validSurvival.savedAt || 0) ? validSandbox : validSurvival;
  }
  return validSurvival ?? validSandbox;
}

export async function hasSavedWorld(slotKey?: string): Promise<boolean> {
  if (slotKey) {
    const data = await loadWorldState(slotKey);
    return Boolean(data && data.blocks && data.blocks.length > 0);
  }
  const recent = await loadMostRecentWorldState();
  return Boolean(recent);
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_SETTINGS.keybinds } };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keybinds: {
        ...DEFAULT_SETTINGS.keybinds,
        ...(parsed.keybinds || {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_SETTINGS.keybinds } };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export async function saveCustomSound(
  key: string,
  fileName: string,
  mimeType: string,
  data: ArrayBuffer,
): Promise<boolean> {
  try {
    const db = await openDB();
    if (!db) return false;
    const record: StoredCustomSound = {
      key,
      fileName,
      mimeType,
      data,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SOUNDS, 'readwrite');
      tx.objectStore(STORE_SOUNDS).put(record, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadAllCustomSounds(): Promise<StoredCustomSound[]> {
  try {
    const db = await openDB();
    if (!db) return [];
    const results = await new Promise<StoredCustomSound[]>((resolve) => {
      const tx = db.transaction(STORE_SOUNDS, 'readonly');
      const req = tx.objectStore(STORE_SOUNDS).getAll();
      req.onsuccess = () => resolve((req.result as StoredCustomSound[]) || []);
      req.onerror = () => resolve([]);
    });
    db.close();
    return results;
  } catch {
    return [];
  }
}

export async function deleteCustomSound(key: string): Promise<boolean> {
  try {
    const db = await openDB();
    if (!db) return false;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SOUNDS, 'readwrite');
      tx.objectStore(STORE_SOUNDS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function clearAllCustomSounds(): Promise<boolean> {
  try {
    const db = await openDB();
    if (!db) return false;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SOUNDS, 'readwrite');
      tx.objectStore(STORE_SOUNDS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}


import type {
  AgeGroup,
  CalibrationSettings,
  ContrastThresholdRecord,
  CooldownSettings,
  Locale,
  WorkoutSession,
} from './types';
import { DEFAULT_CALIBRATION } from './calibration';

const DB_NAME = 'visiongym-db';
const DB_VERSION = 1;

const STORES = {
  settings: 'settings',
  sessions: 'sessions',
  contrastThresholds: 'contrast_thresholds',
} as const;

export const DEFAULT_COOLDOWN: CooldownSettings = {
  enabled: true,
  intervalMinutes: 20,
  breakDurationSec: 20,
  blinkRemindersEnabled: true,
  blinkIntervalSec: 15,
};

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDB(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.sessions)) {
        const sessionStore = db.createObjectStore(STORES.sessions, { keyPath: 'id' });
        sessionStore.createIndex('startedAt', 'startedAt', { unique: false });
        sessionStore.createIndex('module', 'module', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.contrastThresholds)) {
        const contrastStore = db.createObjectStore(STORES.contrastThresholds, { keyPath: 'id' });
        contrastStore.createIndex('recordedAt', 'recordedAt', { unique: false });
        contrastStore.createIndex('spatialFrequencyCpd', 'spatialFrequencyCpd', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open VisionGym IndexedDB.'));
    };
  });

  return dbPromise;
}

async function getSetting<T>(key: string): Promise<T | null> {
  if (!isIndexedDBAvailable()) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.settings, 'readonly');
    const store = tx.objectStore(STORES.settings);
    const req = store.get(key);
    req.onsuccess = () => {
      resolve(req.result ? (req.result.value as T) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function setSetting<T>(key: string, value: T): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.settings, 'readwrite');
    const store = tx.objectStore(STORES.settings);
    store.put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCalibrationSettings(): Promise<CalibrationSettings | null> {
  try {
    return await getSetting<CalibrationSettings>('calibration');
  } catch {
    return null;
  }
}

export async function saveCalibrationSettings(settings: CalibrationSettings): Promise<void> {
  await setSetting('calibration', settings);
}

export async function getCooldownSettings(): Promise<CooldownSettings> {
  try {
    const saved = await getSetting<CooldownSettings>('cooldown');
    return saved ? { ...DEFAULT_COOLDOWN, ...saved } : DEFAULT_COOLDOWN;
  } catch {
    return DEFAULT_COOLDOWN;
  }
}

export async function getLocale(): Promise<Locale> {
  try {
    const saved = await getSetting<Locale>('locale');
    return saved === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

export async function saveLocale(locale: Locale): Promise<void> {
  await setSetting('locale', locale);
}

export async function getVoiceEnabled(): Promise<boolean> {
  try {
    const saved = await getSetting<boolean>('voiceEnabled');
    return typeof saved === 'boolean' ? saved : true;
  } catch {
    return true;
  }
}

export async function saveVoiceEnabled(enabled: boolean): Promise<void> {
  await setSetting('voiceEnabled', enabled);
}

export async function getMusicEnabled(): Promise<boolean> {
  try {
    const saved = await getSetting<boolean>('musicEnabled');
    return typeof saved === 'boolean' ? saved : true;
  } catch {
    return true;
  }
}

export async function saveMusicEnabled(enabled: boolean): Promise<void> {
  await setSetting('musicEnabled', enabled);
}

export async function getMusicVolume(): Promise<number> {
  try {
    const saved = await getSetting<number>('musicVolume');
    if (typeof saved === 'number' && Number.isFinite(saved)) {
      return Math.min(0.8, Math.max(0.05, saved));
    }
    return 0.25;
  } catch {
    return 0.25;
  }
}

export async function saveMusicVolume(volume: number): Promise<void> {
  const clamped = Math.min(0.8, Math.max(0.05, volume));
  await setSetting('musicVolume', clamped);
}

const VALID_AGE_GROUPS: AgeGroup[] = ['none', '18-29', '30-44', '45-59', '60+'];

export async function getAgeGroup(): Promise<AgeGroup> {
  try {
    const saved = await getSetting<AgeGroup>('ageGroup');
    return saved && VALID_AGE_GROUPS.includes(saved) ? saved : 'none';
  } catch {
    return 'none';
  }
}

export async function saveAgeGroup(ageGroup: AgeGroup): Promise<void> {
  await setSetting('ageGroup', ageGroup);
}

export async function saveCooldownSettings(settings: CooldownSettings): Promise<void> {
  await setSetting('cooldown', settings);
}

export async function addWorkoutSession(session: WorkoutSession): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.sessions, 'readwrite');
    tx.objectStore(STORES.sessions).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getWorkoutSessions(): Promise<WorkoutSession[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.sessions, 'readonly');
      const req = tx.objectStore(STORES.sessions).getAll();
      req.onsuccess = () => {
        const items = (req.result as WorkoutSession[]) ?? [];
        items.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function addContrastThreshold(record: ContrastThresholdRecord): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.contrastThresholds, 'readwrite');
    tx.objectStore(STORES.contrastThresholds).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getContrastThresholds(): Promise<ContrastThresholdRecord[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.contrastThresholds, 'readonly');
      const req = tx.objectStore(STORES.contrastThresholds).getAll();
      req.onsuccess = () => {
        const items = (req.result as ContrastThresholdRecord[]) ?? [];
        items.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function clearAllData(): Promise<void> {
  if (!isIndexedDBAvailable()) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [STORES.settings, STORES.sessions, STORES.contrastThresholds],
      'readwrite'
    );
    tx.objectStore(STORES.settings).clear();
    tx.objectStore(STORES.sessions).clear();
    tx.objectStore(STORES.contrastThresholds).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export { DEFAULT_CALIBRATION };

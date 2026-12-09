const DB_NAME = 'menim-musiqim-audio-db';
const DB_VERSION = 1;
const STORE_NAME = 'audio_blobs';

export async function requestPersistentStorage(): Promise<boolean> {
  const storage = navigator.storage;
  if (!storage?.persist || !storage.persisted) return false;
  if (await storage.persisted()) return true;
  return storage.persist();
}

interface StoredAudioRecord {
  key: string; // `${uid}:${trackId}`
  uid: string;
  trackId: string;
  mimeType: string;
  size: number;
  blob: Blob;
  cachedAt: number;
}

function makeKey(uid: string, trackId: string): string {
  return `${uid}:${trackId}`;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        store.createIndex('uid', 'uid', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioBlobOffline(
  uid: string,
  trackId: string,
  blob: Blob,
  mimeType: string
): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredAudioRecord = {
      key: makeKey(uid, trackId),
      uid,
      trackId,
      mimeType,
      size: blob.size,
      blob,
      cachedAt: Date.now(),
    };
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getAudioBlobOffline(
  uid: string,
  trackId: string
): Promise<Blob | null> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(makeKey(uid, trackId));
    req.onsuccess = () => {
      db.close();
      const record = req.result as StoredAudioRecord | undefined;
      resolve(record ? record.blob : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteAudioBlobOffline(
  uid: string,
  trackId: string
): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(makeKey(uid, trackId));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listCachedTrackIds(
  uid: string
): Promise<{ ids: Set<string>; totalBytes: number }> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('uid');
    const req = index.getAll(uid);
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as StoredAudioRecord[]) || [];
      const ids = new Set<string>();
      let totalBytes = 0;
      for (const row of rows) {
        ids.add(row.trackId);
        totalBytes += row.size || 0;
      }
      resolve({ ids, totalBytes });
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

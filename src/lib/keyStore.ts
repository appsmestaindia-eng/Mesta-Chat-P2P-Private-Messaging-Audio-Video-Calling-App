const DB_NAME = 'mesta-e2ee';
const STORE = 'identity';
const DB_VERSION = 1;

export interface DeviceIdentity {
  userId: string;
  deviceId: string;
  pair: CryptoKeyPair;
  publicJwk: JsonWebKey;
  privateJwk?: JsonWebKey;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDeviceIdentity(identity: DeviceIdentity): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(identity, 'current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadDeviceIdentity(): Promise<DeviceIdentity | null> {
  const db = await openDb();
  const value = await new Promise<DeviceIdentity | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get('current');
    request.onsuccess = () => resolve((request.result as DeviceIdentity) ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return value;
}

export async function clearDeviceIdentity(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete('current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

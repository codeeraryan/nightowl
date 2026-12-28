import axios from 'axios';

const DB_NAME = 'nightowl-e2ee';
const STORE_NAME = 'keys';

export interface StoredKeyPair {
  userId: string;
  publicKeyJwk: string;
  privateKey: CryptoKey;
}

const arrayBufferToBase64 = (buffer: ArrayBuffer | Uint8Array): string => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const base64ToUint8Array = (base64: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const openKeyDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'userId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const getStoredKeyPair = async (userId: string): Promise<StoredKeyPair | null> => {
  try {
    const db = await openKeyDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(userId);
      req.onsuccess = () => resolve((req.result as StoredKeyPair | undefined) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
};

export const saveKeyPair = async (record: StoredKeyPair): Promise<void> => {
  const db = await openKeyDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
};

/**
 * Generates an ECDH P-256 key pair in the browser.
 * Private key is non-extractable and stored only in IndexedDB.
 */
export const generateEcdhKeyPair = async (): Promise<{
  publicKeyJwk: string;
  privateKey: CryptoKey;
}> => {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey']
  );

  const exportedPublic = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  return {
    publicKeyJwk: JSON.stringify(exportedPublic),
    privateKey: keyPair.privateKey,
  };
};

/**
 * Ensures the logged-in user has an ECDH key pair in IndexedDB and
 * syncs the public key to the backend if missing or newly generated.
 */
export const ensureUserKeyPair = async (
  userId: string,
  token: string,
  serverPublicKey?: string
): Promise<StoredKeyPair> => {
  const existing = await getStoredKeyPair(userId);
  if (existing) {
    if (!serverPublicKey || serverPublicKey !== existing.publicKeyJwk) {
      await axios.put(
        '/api/user/public-key',
        { publicKey: existing.publicKeyJwk },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    }
    return existing;
  }

  const { publicKeyJwk, privateKey } = await generateEcdhKeyPair();
  const record: StoredKeyPair = { userId, publicKeyJwk, privateKey };
  await saveKeyPair(record);

  await axios.put(
    '/api/user/public-key',
    { publicKey: publicKeyJwk },
    { headers: { Authorization: `Bearer ${token}` } }
  );

  return record;
};

const deriveSharedAesKey = async (
  privateKey: CryptoKey,
  peerPublicKeyJwkString: string
): Promise<CryptoKey> => {
  const jwk = JSON.parse(peerPublicKeyJwkString) as JsonWebKey;
  const peerPublicKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: peerPublicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

export const encryptMessage = async (
  plaintext: string,
  privateKey: CryptoKey,
  peerPublicKeyJwkString: string
): Promise<{ ciphertext: string; iv: string }> => {
  const aesKey = await deriveSharedAesKey(privateKey, peerPublicKeyJwkString);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv),
  };
};

export const decryptMessage = async (
  ciphertextB64: string,
  ivB64: string,
  privateKey: CryptoKey,
  peerPublicKeyJwkString: string
): Promise<string> => {
  const aesKey = await deriveSharedAesKey(privateKey, peerPublicKeyJwkString);
  const iv = base64ToUint8Array(ivB64);
  const ciphertext = base64ToUint8Array(ciphertextB64);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
};

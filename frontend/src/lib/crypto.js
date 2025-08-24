// Simple AES-GCM crypto helpers using Web Crypto API
// Passcode is never stored; the caller holds it in component state only.

function textEncoder() { return new TextEncoder(); }
function textDecoder() { return new TextDecoder(); }

async function deriveKey(passcode, salt) {
  const enc = textEncoder().encode(passcode);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc,
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 250000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  return key;
}

function toBase64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function fromBase64(str) {
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function encryptJSON(passcode, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(passcode, salt);
  const json = JSON.stringify(obj);
  const data = textEncoder().encode(json);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  return {
    enc: true,
    v: 1,
    alg: "AES-GCM",
    iv: toBase64(iv.buffer),
    salt: toBase64(salt.buffer),
    ct: toBase64(cipher),
  };
}

export async function decryptJSON(passcode, payload) {
  if (!payload || !payload.enc) throw new Error("Not an encrypted payload");
  const iv = new Uint8Array(fromBase64(payload.iv));
  const salt = new Uint8Array(fromBase64(payload.salt));
  const key = await deriveKey(passcode, salt);
  const cipherBuf = fromBase64(payload.ct);
  const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipherBuf);
  const json = textDecoder().decode(plainBuf);
  return JSON.parse(json);
}

export function isEncryptedJSON(obj) {
  return !!(obj && obj.enc && obj.iv && obj.salt && obj.ct);
}
// Only the open editor has the random key. Bind the saved response to the
// exact request so changing the prompt, focus or design cannot replay it.
const utf8 = new TextEncoder();
async function key(hex: string) {
  const bytes = Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(secret: string, request: string, result: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8.encode(request) },
    await key(secret),
    utf8.encode(JSON.stringify(result)),
  );
  const bytes = new Uint8Array(iv.length + data.byteLength);
  bytes.set(iv);
  bytes.set(new Uint8Array(data), iv.length);
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
}

export async function unseal(secret: string, request: string, payload: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(payload), (ch) => ch.charCodeAt(0));
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.subarray(0, 12), additionalData: utf8.encode(request) },
    await key(secret),
    bytes.subarray(12),
  );
  return JSON.parse(new TextDecoder().decode(data));
}

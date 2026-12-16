// Verifies an access code against a stored PBKDF2-SHA256 hash (Web Crypto).
export interface StoredCode { iterations: number; salt: string; hash: string }

const fromHex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));
const toHex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function hashCode(code: string, salt: string, iterations: number): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Deze pagina moet via https worden geopend.');
  const key = await subtle.importKey('raw', new TextEncoder().encode(code.trim()), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations }, key, 256);
  return toHex(bits);
}

export async function checkCode(code: string, stored: StoredCode): Promise<boolean> {
  return (await hashCode(code, stored.salt, stored.iterations)) === stored.hash;
}

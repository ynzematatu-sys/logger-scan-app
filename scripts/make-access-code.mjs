// Usage: node scripts/make-access-code.mjs <code>
// Prints the salt + hash to paste into src/config/accessCode.ts. The code itself is never stored.
import { webcrypto as crypto } from 'node:crypto';

const code = process.argv[2];
if (!code) { console.error('Gebruik: node scripts/make-access-code.mjs <code>'); process.exit(1); }
const iterations = 300_000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
const hex = (b) => Buffer.from(b).toString('hex');
console.log(JSON.stringify({ iterations, salt: hex(salt), hash: hex(bits) }, null, 2));

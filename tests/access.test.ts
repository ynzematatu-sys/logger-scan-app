import { describe, expect, it } from 'vitest';
import { checkCode, hashCode } from '../src/domain/accessCheck';
import { ACCESS_CODE } from '../src/config/accessCode';

describe('toegangscode', () => {
  it('accepteert alleen de juiste code (eigen testcode, niet de echte)', async () => {
    const stored = { iterations: 1000, salt: '00112233445566778899aabbccddeeff', hash: '' };
    stored.hash = await hashCode('1234', stored.salt, stored.iterations);
    expect(await checkCode('1234', stored)).toBe(true);
    expect(await checkCode(' 1234 ', stored)).toBe(true);
    expect(await checkCode('1235', stored)).toBe(false);
  });
  it('de opgeslagen code is een hash, geen leesbare code', () => {
    expect(ACCESS_CODE.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(ACCESS_CODE.iterations).toBeGreaterThanOrEqual(100000);
  });
});

import bs58 from 'bs58';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Solana public key: base58, 32–44 chars, decodes to exactly 32 bytes. */
export function isValidSolanaAddress(input: string): boolean {
  const s = input.trim();
  if (!BASE58_RE.test(s)) return false;
  try {
    return bs58.decode(s).length === 32;
  } catch {
    return false;
  }
}

/** Accepts pasted text like "solana:<addr>?amount=1" or surrounding whitespace. */
export function normalizeAddressInput(input: string): string {
  let s = input.trim();
  if (s.toLowerCase().startsWith('solana:')) s = s.slice(7);
  const q = s.indexOf('?');
  if (q >= 0) s = s.slice(0, q);
  return s.trim();
}

export function shortAddress(addr: string | null | undefined, head = 4, tail = 4): string {
  if (!addr) return '';
  if (addr.length <= head + tail + 1) return addr;
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}

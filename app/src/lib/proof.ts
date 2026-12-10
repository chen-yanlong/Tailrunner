import bs58 from 'bs58';
import nacl from 'tweetnacl';

export const SIGNATURE_LENGTH = 64;

export function buildProofMessage(p: { address: string; score: number | null; grade: string | null; ts: Date | string }): string {
  const ts = typeof p.ts === 'string' ? p.ts : p.ts.toISOString();
  const score = p.score == null ? 'n/a' : String(p.score);
  const grade = p.grade ?? '-';
  return `TAILRUNNER proof of scan\nwallet: ${p.address}\nscore: ${score} (${grade})\nts: ${ts}`;
}

export function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** MWA signMessages returns message||signature (some wallets: signature only). The signature is the last 64 bytes. */
export function extractSignature(signedPayload: Uint8Array): Uint8Array {
  if (signedPayload.length < SIGNATURE_LENGTH) throw new Error('Signed payload too short');
  return signedPayload.slice(signedPayload.length - SIGNATURE_LENGTH);
}

export function verifyProofSignature(message: string | Uint8Array, signature: Uint8Array, addressBase58: string): boolean {
  try {
    const pk = bs58.decode(addressBase58);
    if (pk.length !== 32 || signature.length !== SIGNATURE_LENGTH) return false;
    const msg = typeof message === 'string' ? utf8(message) : message;
    return nacl.sign.detached.verify(msg, signature, pk);
  } catch {
    return false;
  }
}

export function truncateSignature(sigBase58: string, n = 8): string {
  return sigBase58.length <= n * 2 + 1 ? sigBase58 : `${sigBase58.slice(0, n)}…${sigBase58.slice(-n)}`;
}

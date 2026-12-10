import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { buildProofMessage, extractSignature, truncateSignature, utf8, verifyProofSignature } from '../lib/proof';

describe('proof of scan', () => {
  const kp = nacl.sign.keyPair.fromSeed(new Uint8Array(32).fill(7));
  const address = bs58.encode(kp.publicKey);

  it('builds the exact message format', () => {
    expect(buildProofMessage({ address: 'ADDR', score: 67, grade: 'C', ts: '2026-12-10T12:00:00.000Z' })).toBe(
      'TAILRUNNER proof of scan\nwallet: ADDR\nscore: 67 (C)\nts: 2026-12-10T12:00:00.000Z',
    );
    expect(buildProofMessage({ address: 'A', score: null, grade: null, ts: new Date(0) })).toBe(
      'TAILRUNNER proof of scan\nwallet: A\nscore: n/a (-)\nts: 1970-01-01T00:00:00.000Z',
    );
  });

  it('verifies a real ed25519 signature and rejects tampering', () => {
    const msg = buildProofMessage({ address, score: 90, grade: 'A', ts: '2026-12-10T00:00:00Z' });
    const sig = nacl.sign.detached(utf8(msg), kp.secretKey);
    expect(verifyProofSignature(msg, sig, address)).toBe(true);
    expect(verifyProofSignature(msg.replace('90', '99'), sig, address)).toBe(false);
    const other = bs58.encode(nacl.sign.keyPair().publicKey);
    expect(verifyProofSignature(msg, sig, other)).toBe(false);
    expect(verifyProofSignature(msg, sig.slice(0, 10), address)).toBe(false);
    expect(verifyProofSignature(msg, sig, 'bad')).toBe(false);
  });

  it('extracts the signature from MWA signed payloads (message||sig or sig only)', () => {
    const msg = utf8('hello');
    const sig = nacl.sign.detached(msg, kp.secretKey);
    const combined = new Uint8Array([...msg, ...sig]);
    expect(Array.from(extractSignature(combined))).toEqual(Array.from(sig));
    expect(Array.from(extractSignature(sig))).toEqual(Array.from(sig));
    expect(() => extractSignature(new Uint8Array(10))).toThrow();
  });

  it('truncates signatures', () => {
    const s = bs58.encode(new Uint8Array(64).fill(9));
    expect(truncateSignature(s, 8)).toMatch(/^.{8}….{8}$/);
  });
});

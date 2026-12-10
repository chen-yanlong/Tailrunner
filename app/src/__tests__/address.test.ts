import { isValidSolanaAddress, normalizeAddressInput, shortAddress } from '../lib/address';

describe('address validation', () => {
  it('accepts real Solana addresses (32–44 base58 chars, 32 bytes)', () => {
    expect(isValidSolanaAddress('5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5')).toBe(true);
    expect(isValidSolanaAddress('So11111111111111111111111111111111111111112')).toBe(true);
    expect(isValidSolanaAddress('11111111111111111111111111111111')).toBe(true); // system program, 32 chars
    expect(isValidSolanaAddress('  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v  ')).toBe(true);
  });
  it('rejects junk, wrong alphabet, wrong length', () => {
    expect(isValidSolanaAddress('')).toBe(false);
    expect(isValidSolanaAddress('hello')).toBe(false);
    expect(isValidSolanaAddress('0x742d35Cc6634C0532925a3b844Bc454e4438f44e')).toBe(false);
    expect(isValidSolanaAddress('5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe0')).toBe(false); // '0' not base58
    expect(isValidSolanaAddress('5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5abc')).toBe(false); // 47 chars
    expect(isValidSolanaAddress('1111111111111111111111111111111')).toBe(false); // 31 chars
    expect(isValidSolanaAddress('zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz')).toBe(false); // decodes to 33 bytes
  });
  it('normalizes solana: URIs', () => {
    expect(normalizeAddressInput(' solana:5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5?amount=1 ')).toBe(
      '5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5',
    );
  });
  it('shortens addresses', () => {
    expect(shortAddress('5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5')).toBe('5dHF…1Pe5');
    expect(shortAddress(null)).toBe('');
    expect(shortAddress('abc')).toBe('abc');
  });
});

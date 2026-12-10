// Thin wrapper over the official Solana Mobile Wallet Adapter protocol (Android, native module).
// Read-only app: only authorize / reauthorize / deauthorize / signMessages are used. Never transactions.
import { transact, type Account, type AuthorizationResult } from '@solana-mobile/mobile-wallet-adapter-protocol';
import bs58 from 'bs58';
import { Buffer } from 'buffer';
import { APP_IDENTITY, SOLANA_CHAIN } from '../config';
import { extractSignature } from '../lib/proof';

export type WalletSession = { address: string; authToken: string; walletUriBase: string | null; label: string | null };

export type MwaErrorKind = 'noWallet' | 'declined' | 'other';
export class MwaError extends Error {
  kind: MwaErrorKind;
  constructor(kind: MwaErrorKind, message: string) {
    super(message);
    this.name = 'MwaError';
    this.kind = kind;
  }
}

export function classifyMwaError(e: unknown): MwaError {
  if (e instanceof MwaError) return e;
  const code = (e as { code?: string | number })?.code;
  const msg = String((e as Error)?.message ?? e ?? '');
  if (code === 'ERROR_WALLET_NOT_FOUND' || /no installed wallet|wallet not found|ActivityNotFound/i.test(msg)) {
    return new MwaError('noWallet', msg);
  }
  if (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'ERROR_SESSION_CLOSED' ||
    code === -1 || // ERROR_AUTHORIZATION_FAILED (user declined)
    code === -3 || // ERROR_NOT_SIGNED
    /declin|cancel|reject|not signed|authorization request failed/i.test(msg)
  ) {
    return new MwaError('declined', msg);
  }
  return new MwaError('other', msg || 'Unknown wallet error');
}

export function accountToBase58(account: Account): string {
  const a = account as { address: string; publicKey?: Uint8Array };
  if (a.publicKey && a.publicKey.length === 32) return bs58.encode(a.publicKey);
  // MWA returns base64-encoded 32-byte public keys.
  const bytes = Buffer.from(a.address, 'base64');
  if (bytes.length === 32) return bs58.encode(bytes);
  return a.address; // already base58 (defensive)
}

function sessionFrom(auth: AuthorizationResult): WalletSession {
  const acc = auth.accounts[0];
  if (!acc) throw new MwaError('other', 'Wallet returned no accounts');
  return {
    address: accountToBase58(acc),
    authToken: auth.auth_token,
    walletUriBase: auth.wallet_uri_base ?? null,
    label: (acc as { label?: string }).label ?? null,
  };
}

type Wallet = Parameters<Parameters<typeof transact>[0]>[0];

async function authorizeIn(wallet: Wallet, authToken?: string | null): Promise<AuthorizationResult> {
  return wallet.authorize({
    chain: SOLANA_CHAIN,
    identity: APP_IDENTITY,
    ...(authToken ? { auth_token: authToken } : {}),
  });
}

/** authorize (or silently reauthorize with a cached token). */
export async function connect(cachedToken?: string | null): Promise<WalletSession> {
  try {
    return await transact(async (wallet) => {
      try {
        return sessionFrom(await authorizeIn(wallet, cachedToken));
      } catch (e) {
        // Stale token → fall back to a fresh authorize in the same session.
        if (cachedToken) return sessionFrom(await authorizeIn(wallet, null));
        throw e;
      }
    });
  } catch (e) {
    throw classifyMwaError(e);
  }
}

export async function disconnect(authToken: string): Promise<void> {
  try {
    await transact(async (wallet) => {
      await wallet.deauthorize({ auth_token: authToken });
    });
  } catch (e) {
    throw classifyMwaError(e);
  }
}

/**
 * Reauthorizes, builds the message for the authorized address, and signs it.
 * Returns the (possibly refreshed) session, the signed bytes and the 64-byte signature.
 */
export async function signMessage(
  buildMessage: (address: string) => Uint8Array,
  session: WalletSession,
): Promise<{ session: WalletSession; message: Uint8Array; signature: Uint8Array }> {
  try {
    return await transact(async (wallet) => {
      let auth: AuthorizationResult;
      try {
        auth = await authorizeIn(wallet, session.authToken);
      } catch {
        auth = await authorizeIn(wallet, null);
      }
      const next = sessionFrom(auth);
      const addressB64 = (auth.accounts[0] as { address: string }).address;
      const message = buildMessage(next.address);
      const res = await wallet.signMessages({
        addresses: [addressB64],
        payloads: [Buffer.from(message).toString('base64')],
      });
      const signed = res.signed_payloads[0];
      if (!signed) throw new MwaError('other', 'Wallet returned no signature');
      return { session: next, message, signature: extractSignature(new Uint8Array(Buffer.from(signed, 'base64'))) };
    });
  } catch (e) {
    throw classifyMwaError(e);
  }
}

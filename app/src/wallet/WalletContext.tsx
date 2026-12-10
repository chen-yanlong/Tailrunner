import bs58 from 'bs58';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildProofMessage, utf8, verifyProofSignature } from '../lib/proof';
import * as mwa from './mwa';

const KEY = 'tailrunner.mwa.session';

export type Proof = {
  message: string;
  signature: string; // base58
  verified: boolean;
  address: string;
  ts: string;
};

type Ctx = {
  session: mwa.WalletSession | null;
  busy: boolean;
  connect: () => Promise<mwa.WalletSession>;
  disconnect: () => Promise<void>;
  signProof: (p: { address: string; score: number | null; grade: string | null }) => Promise<Proof>;
};

const WalletContext = createContext<Ctx | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<mwa.WalletSession | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((raw) => {
        if (raw) setSession(JSON.parse(raw) as mwa.WalletSession);
      })
      .catch(() => {});
  }, []);

  const persist = useCallback(async (s: mwa.WalletSession | null) => {
    setSession(s);
    try {
      if (s) await SecureStore.setItemAsync(KEY, JSON.stringify(s));
      else await SecureStore.deleteItemAsync(KEY);
    } catch {
      // storage is best-effort
    }
  }, []);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      const s = await mwa.connect(session?.authToken);
      await persist(s);
      return s;
    } finally {
      setBusy(false);
    }
  }, [session, persist]);

  const disconnect = useCallback(async () => {
    const token = session?.authToken;
    await persist(null);
    if (token) {
      try {
        await mwa.disconnect(token);
      } catch {
        // Local state is already cleared; a failed deauthorize just leaves a stale token in the wallet.
      }
    }
  }, [session, persist]);

  const signProof = useCallback<Ctx['signProof']>(
    async (p) => {
      if (!session) throw new mwa.MwaError('other', 'Not connected');
      setBusy(true);
      try {
        const ts = new Date().toISOString();
        let message = '';
        const { session: next, signature } = await mwa.signMessage((address) => {
          message = buildProofMessage({ ...p, address, ts });
          return utf8(message);
        }, session);
        await persist(next);
        return {
          message,
          signature: bs58.encode(signature),
          verified: verifyProofSignature(message, signature, next.address),
          address: next.address,
          ts,
        };
      } finally {
        setBusy(false);
      }
    },
    [session, persist],
  );

  const value = useMemo(() => ({ session, busy, connect, disconnect, signProof }), [session, busy, connect, disconnect, signProof]);
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Ctx {
  const c = useContext(WalletContext);
  if (!c) throw new Error('useWallet outside WalletProvider');
  return c;
}

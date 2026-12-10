// Seeker Genesis Token (SGT) check — method from Solana Mobile's official SGT verification guide
// (see constants.ts for sources). All four properties must match on a Token-2022 mint.
import { SGT_GROUP_MINT, SGT_METADATA_ADDRESS, SGT_MINT_AUTHORITY, TOKEN_2022_PROGRAM_ID } from "./constants";
import { getMints, getTokenAccounts, type MintInfo, type ParsedTokenAccount, type Rpc } from "./rpc";

export function isSgtMint(m: MintInfo | null): boolean {
  if (!m || m.mintAuthority !== SGT_MINT_AUTHORITY) return false;
  const ext = (name: string) => m.extensions.find((e) => e?.extension === name)?.state;
  const mp = ext("metadataPointer");
  const gm = ext("tokenGroupMember");
  return (
    mp?.authority === SGT_MINT_AUTHORITY &&
    mp?.metadataAddress === SGT_METADATA_ADDRESS &&
    gm?.group === SGT_GROUP_MINT
  );
}

/** Returns the first SGT mint held (non-zero balance) by the owner's Token-2022 accounts. RPC errors propagate. */
export async function findSgt(rpc: Rpc, owner: string, t22Accounts?: ParsedTokenAccount[]): Promise<{ hasSGT: boolean; sgtMint: string | null }> {
  const accounts = t22Accounts ?? (await getTokenAccounts(rpc, owner, TOKEN_2022_PROGRAM_ID));
  // SGTs are 0-decimal, supply-1 tokens; only those can match, which keeps the mint lookup small.
  const candidates = [...new Set(accounts.filter((a) => a.amountRaw !== "0" && a.decimals === 0).map((a) => a.mint))];
  if (!candidates.length) return { hasSGT: false, sgtMint: null };
  const mints = await getMints(rpc, candidates);
  for (const mint of candidates) if (isSgtMint(mints.get(mint) ?? null)) return { hasSGT: true, sgtMint: mint };
  return { hasSGT: false, sgtMint: null };
}

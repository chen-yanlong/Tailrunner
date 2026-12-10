import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SGT_GROUP_MINT, WSOL_MINT } from "../src/constants";
import { parseMintAccount, parseTokenAccounts, toHoldings } from "../src/rpc";
import { findSgt, isSgtMint } from "../src/seeker";
import type { Rpc } from "../src/rpc";

const load = (f: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", "rpc", f), "utf8"));
const acct = (mint: string, amount: string, decimals: number, ui: number) => ({
  account: { data: { parsed: { info: { mint, tokenAmount: { amount, decimals, uiAmount: ui, uiAmountString: String(ui) } } } } },
});

describe("holdings", () => {
  it("adds SOL as wSOL, drops zero balances and NFTs, merges duplicates", () => {
    const spl = parseTokenAccounts({
      value: [acct("A", "0", 6, 0), acct("NFT", "1", 0, 1), acct("B", "1500000", 6, 1.5), acct(WSOL_MINT, "500000000", 9, 0.5)],
    });
    const t22 = parseTokenAccounts({ value: [acct("C", "42", 0, 42)] });
    const h = toHoldings(2_000_000_000, spl, t22);
    expect(h.map((x) => [x.mint, x.amount])).toEqual([
      [WSOL_MINT, 2.5],
      ["B", 1.5],
      ["C", 42],
    ]);
  });
  it("no SOL entry when balance 0", () => {
    expect(toHoldings(0, [], [])).toEqual([]);
  });
});

describe("SGT check (real mainnet account shapes)", () => {
  const member = load("sgt-member-mint.json").result.value;
  const mint = "CzQH8LyBR7SuUPGx2nnWgn1e54HZtpWyDqHXhu9qmC2q";

  it("real SGT member mint passes all four checks", () => {
    expect(isSgtMint(parseMintAccount(mint, member))).toBe(true);
  });
  it("wrong group / authority / metadata pointer fail", () => {
    const clone = () => JSON.parse(JSON.stringify(member));
    const a = clone();
    a.data.parsed.info.mintAuthority = "11111111111111111111111111111111";
    expect(isSgtMint(parseMintAccount(mint, a))).toBe(false);
    const b = clone();
    b.data.parsed.info.extensions.find((e: any) => e.extension === "tokenGroupMember").state.group = "Fake111";
    expect(isSgtMint(parseMintAccount(mint, b))).toBe(false);
    const c = clone();
    c.data.parsed.info.extensions.find((e: any) => e.extension === "metadataPointer").state.metadataAddress = "Fake111";
    expect(isSgtMint(parseMintAccount(mint, c))).toBe(false);
    expect(isSgtMint(null)).toBe(false);
  });
  it("group mint itself is not a member", () => {
    expect(isSgtMint({ mint: SGT_GROUP_MINT, program: "spl-token-2022", decimals: 0, mintAuthority: "x", freezeAuthority: null, extensions: [] })).toBe(false);
  });

  it("findSgt walks the owner's Token-2022 accounts", async () => {
    const t22 = load("t22-accounts-sgt-holder.json").result;
    const rpc: Rpc = {
      async call(method: string, params: any[]): Promise<any> {
        if (method === "getTokenAccountsByOwner") return t22;
        if (method === "getMultipleAccounts") return { value: params[0].map((m: string) => (m === mint ? member : null)) };
        throw new Error(method);
      },
    };
    expect(await findSgt(rpc, "8AxmDchpeDoYqjGGWpMMxyH3S59gujRSUi223AeVL1HU")).toEqual({ hasSGT: true, sgtMint: mint });
  });
  it("findSgt with no accounts → false; RPC error propagates", async () => {
    const empty: Rpc = { async call(): Promise<any> { return { value: [] }; } };
    expect(await findSgt(empty, "x")).toEqual({ hasSGT: false, sgtMint: null });
    const broken: Rpc = { async call(): Promise<any> { throw new Error("down"); } };
    await expect(findSgt(broken, "x")).rejects.toThrow();
  });
});

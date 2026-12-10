import { describe, it, expect } from "vitest";
import { normalizeRpcUrl } from "../src/rpc";

describe("normalizeRpcUrl", () => {
  it("converts websocket URLs to http(s)", () => {
    expect(normalizeRpcUrl("wss://mainnet.helius-rpc.com/?api-key=k")).toBe("https://mainnet.helius-rpc.com/?api-key=k");
    expect(normalizeRpcUrl("ws://localhost:8900")).toBe("http://localhost:8900");
  });
  it("trims whitespace and quotes; keeps https", () => {
    expect(normalizeRpcUrl('  "https://x.y/?a=1" ')).toBe("https://x.y/?a=1");
    expect(normalizeRpcUrl(undefined)).toBe("");
  });
});

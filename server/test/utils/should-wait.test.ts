import { describe, expect, it } from "vitest";

import shouldWait from "../../utils/should-wait";

describe("should wait", () => {
  it.each([
    ["Timelocked", "is still locked", 50, [{ nonce: 3n, unlock: 101n }], true],
    ["Timelocked", "is unlocked", 50, [{ nonce: 3n, unlock: 100n }], false],
    ["Timelocked", "was just unlocked", 0, [{ nonce: 3n, unlock: 100n }], true],
    ["NotNext", "has an earlier one", 50, [{ nonce: 2n, unlock: 0n }], true],
    ["NotNext", "is the first one", 50, [{ nonce: 3n, unlock: 0n }], false],
    ["NotNext", "became the first one", 0, [{ nonce: 3n, unlock: 0n }], true],
  ] as const)("on %s when the proposal %s after %i retries", (reason, _, retryCount, pending, expected) => {
    expect(shouldWait(reason, { nonce: 3n, retryCount }, pending, 100n)).toBe(expected);
  });
});

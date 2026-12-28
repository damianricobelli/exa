import { beforeEach, describe, expect, it, vi } from "vitest";

import sharedKey from "@exactly/common/alchemy-api-key";

describe("alchemy api key", () => {
  beforeEach(() => {
    vi.resetModules();
    return () => vi.unstubAllEnvs();
  });

  it.each([
    ["own", "server-key", "server-key"],
    ["shared", "", sharedKey],
  ])("uses the %s key", async (_, value, expected) => {
    vi.stubEnv("ALCHEMY_API_KEY", value);

    await expect(import("../../utils/alchemy-api-key")).resolves.toHaveProperty("default", expected);
  });
});

import { queryOptions, skipToken } from "@tanstack/react-query";

import { bridgeFiatCurrencies } from "./currencies";
import { getRampQuote } from "./server";

export default function withdrawQuoteOptions(
  currency: BridgeCurrency | undefined,
  externalAccountId: string,
  transferId?: string,
) {
  return queryOptions({
    queryKey: ["ramp", "quote", "offramp", { currency, externalAccountId, transferId }],
    queryFn:
      currency && externalAccountId
        ? () => getRampQuote({ provider: "bridge", direction: "off", currency, externalAccountId, transferId })
        : skipToken,
  });
}

export function isBridgeCurrency(value: unknown): value is BridgeCurrency {
  const supported: readonly unknown[] = bridgeFiatCurrencies;
  return supported.includes(value);
}

export const minimumWithdraw = 10_000_000n;

type BridgeCurrency = (typeof bridgeFiatCurrencies)[number];

import { queryOptions } from "@tanstack/react-query";

import { formatFiat } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import { getPayAvailability, getPayQuotes } from "../../utils/server";

export function availabilityOptions(timeZone: null | string) {
  return queryOptions({
    queryKey: ["ramp", "pay", "available", timeZone],
    queryFn: getPayAvailability,
    staleTime: 60_000,
    meta: { events: ["kyc", "ramp"] },
  });
}

export function quotesOptions(currencies: Awaited<ReturnType<typeof getPayAvailability>>["currencies"] = []) {
  return queryOptions({
    queryKey: ["ramp", "pay", "quotes", currencies],
    queryFn: () => getPayQuotes(currencies),
    staleTime: 30_000,
    enabled: currencies.length > 0,
  });
}

export function format(rate: string, currency: string, language: string) {
  return `1 USDC = ${formatFiat(parseAmount(rate, 18), language, currency, 18)}`;
}

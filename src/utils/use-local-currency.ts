import { queryOptions, useQuery } from "@tanstack/react-query";

import { getLocalRates } from "./server";
import useTimeZone from "./use-time-zone";
import { availabilityOptions } from "../components/qr/rate-sheet";

export default function useLocalCurrency() {
  const { data: chosen } = useQuery<null | string>({ queryKey: ["settings", "currency"] });
  const { data: detected } = useQuery({
    ...availabilityOptions(useTimeZone()),
    select: ({ currencies }) => currencies[0],
  });
  const currency = chosen ?? detected;
  const { data: rate } = useQuery({
    ...localRatesOptions,
    enabled: !!currency,
    select: (rates) => {
      const value = Number(currency && rates[currency]);
      return value > 0 ? value : undefined;
    },
  });
  return { currency, rate };
}

export const localRatesOptions = queryOptions({
  queryKey: ["ramp", "rates"],
  queryFn: getLocalRates,
  staleTime: 60_000,
});

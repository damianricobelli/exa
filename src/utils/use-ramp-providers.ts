import { useQuery } from "@tanstack/react-query";

import queryClient from "./query-client";
import { getKYCStatus, getRampProviders, origin } from "./server";
import useIsBusiness from "./use-is-business";
import useKYC from "./use-kyc";

export default function useRampProviders(direction: "offramp" | "onramp") {
  const business = useIsBusiness();
  const { approved: isKYCApproved } = useKYC();
  const { data: countryCode } = useQuery({
    queryKey: ["user", "country"],
    queryFn: async () => {
      await getKYCStatus("basic", true);
      return queryClient.getQueryData<string>(["user", "country"]) ?? "";
    },
    staleTime: (query) => (query.state.data ? Infinity : 0),
    retry: false,
    enabled: !business && isKYCApproved,
  });
  const redirectURL = `${origin}${direction === "offramp" ? "/send-funds" : "/add-funds"}`;
  const { data: providers, isPending } = useQuery({
    queryKey: ["ramp", "providers", countryCode, redirectURL],
    queryFn: () => getRampProviders(countryCode, redirectURL),
    enabled: business || !!countryCode,
    staleTime: 0,
  });
  const side = direction === "offramp" ? "off" : "on";
  const hasFiat =
    providers &&
    ((direction === "onramp" && providers.bridge.status === "CONTACT_SUPPORT") ||
      Object.values(providers).some(
        (provider) =>
          !!(
            side in provider ? (provider as Partial<Record<typeof side, { currencies: unknown[] }>>)[side] : undefined
          )?.currencies.some((item) => typeof item === "string") ||
          ("kycCurrencies" in provider && !!provider.kycCurrencies?.[side]?.length) ||
          ("reviewCurrencies" in provider && !!provider.reviewCurrencies?.[side]?.length),
      ));
  const offered = new Set<string>(
    Object.values(providers ?? {}).flatMap((provider) => [
      ...provider.on.currencies.filter((item) => typeof item === "string"),
      ...("kycCurrencies" in provider ? (provider.kycCurrencies?.on ?? []) : []),
      ...("reviewCurrencies" in provider ? (provider.reviewCurrencies?.on ?? []) : []),
    ]),
  );
  const unavailable =
    direction === "onramp" && providers && "unavailableCurrencies" in providers.bridge
      ? (providers.bridge.unavailableCurrencies?.on ?? []).filter((currency) => !offered.has(currency))
      : [];
  return { countryCode, hasFiat, isKYCApproved, isPending, providers, unavailable };
}

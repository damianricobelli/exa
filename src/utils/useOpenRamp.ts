import { useRouter } from "expo-router";

import useIsBusiness from "./useIsBusiness";

export default function useOpenRamp(direction: "offramp" | "onramp") {
  const business = useIsBusiness();
  const router = useRouter();
  const offramp = direction === "offramp";
  return function open({
    contact,
    currency,
    network,
    provider,
    status,
  }: {
    contact?: string;
    currency: string;
    network?: string;
    provider: "bridge" | "manteca";
    status: "ACTIVE" | "CONTACT_SUPPORT" | "NOT_AVAILABLE" | "NOT_STARTED" | "ONBOARDING";
  }) {
    if (business && status !== "ACTIVE") {
      router.push("/business");
      return;
    }
    const params = { currency, provider, ...(network && { network }), ...(contact && { contact }) };
    switch (status) {
      case "NOT_STARTED":
        router.push({ pathname: offramp ? "/send-funds/onboard" : "/add-funds/onboard", params });
        break;
      case "ONBOARDING":
      case "CONTACT_SUPPORT":
        router.push({
          pathname: offramp ? "/send-funds/status" : "/add-funds/status",
          params: { ...params, status, direction },
        });
        break;
      case "ACTIVE":
        if (offramp) {
          router.push({
            pathname: provider === "manteca" ? "/send-funds/destination" : "/send-funds/new-recipient",
            params,
          });
        } else router.push({ pathname: network ? "/add-funds/add-crypto" : "/add-funds/ramp", params });
        break;
    }
  };
}

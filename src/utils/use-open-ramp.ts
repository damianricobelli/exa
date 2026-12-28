import { usePathname, useRouter } from "expo-router";

import useDesktop from "./use-desktop";
import useIsBusiness from "./use-is-business";

export default function useOpenRamp(direction: "offramp" | "onramp") {
  const business = useIsBusiness();
  const router = useRouter();
  const pathname = usePathname();
  const desktop = useDesktop();
  const offramp = direction === "offramp";
  const go = desktop && pathname.startsWith("/add-funds") ? router.replace : router.navigate;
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
      router.navigate("/business");
      return;
    }
    const params = { currency, provider, ...(network && { network }), ...(contact && { contact }) };
    switch (status) {
      case "NOT_STARTED":
        go({ pathname: offramp ? "/send-funds/onboard" : "/add-funds/onboard", params });
        break;
      case "ONBOARDING":
      case "CONTACT_SUPPORT":
      case "NOT_AVAILABLE":
        go({
          pathname: offramp ? "/send-funds/status" : "/add-funds/status",
          params: { ...params, status, direction },
        });
        break;
      case "ACTIVE":
        if (offramp) {
          go({
            pathname: provider === "manteca" ? "/send-funds/destination" : "/send-funds/new-recipient",
            params,
          });
        } else go({ pathname: network ? "/add-funds/add-crypto" : "/add-funds/ramp", params });
        break;
    }
  };
}

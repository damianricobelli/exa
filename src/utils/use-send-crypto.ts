import { useLocalSearchParams, useRouter } from "expo-router";

import { ChainType } from "@lifi/sdk";
import { safeParse } from "valibot";

import { Address } from "@exactly/common/validation";

import queryClient from "./query-client";

export default function useSendCrypto() {
  const router = useRouter();
  const { asset, fromChain, network, receiver: scanned } = useLocalSearchParams();
  return (receiver: string, chainType: ChainType, ens?: string) => {
    if (chainType !== ChainType.EVM) queryClient.setQueryData(["settings", "advanced-mode"], true);
    const preset = safeParse(Address, asset);
    const locked = typeof network === "string" && scanned === receiver ? network : undefined;
    const params = { receiver, ens, chainType, network: locked };
    router.navigate(
      chainType === ChainType.EVM
        ? {
            pathname: "/send-funds/amount",
            params: {
              ...params,
              ...(preset.success &&
                (!locked || locked === fromChain) && {
                  asset: preset.output,
                  ...(typeof fromChain === "string" && { fromChain, toChain: fromChain }),
                }),
            },
          }
        : { pathname: "/send-funds/asset", params },
    );
  };
}

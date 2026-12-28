import { queryOptions, skipToken } from "@tanstack/react-query";
import { createPublicClient, fallback, getAddress, http } from "viem";
import { mainnet } from "viem/chains";
import { normalize, toCoinType } from "viem/ens";

import alchemyAPIKey from "@exactly/common/alchemy-api-key";
import { alchemyChains } from "@exactly/common/generated/chain";
import multicall3 from "@exactly/common/multicall3";

import type { Address } from "viem";

export default function ensOptions(name: string | undefined, chainId: number) {
  return queryOptions({
    queryKey: ["ens", name, chainId],
    queryFn: name
      ? async () => {
          const address = await client.getEnsAddress({ name, coinType: toCoinType(chainId) });
          if (address) return getAddress(address);
          const fallbackAddress = await client.getEnsAddress({ name });
          return fallbackAddress && (await isPortable(fallbackAddress)) ? getAddress(fallbackAddress) : null;
        }
      : skipToken,
    meta: { warnError: () => true },
    retry: false,
    staleTime: 60_000,
  });
}

export function ensName(input: string) {
  const value = input.trim();
  if (!value.includes(".")) return;
  try {
    return normalize(value);
  } catch {} // eslint-disable-line no-empty -- rejects malformed names
}

export async function isPortable(address: Address) {
  const code = await client.getCode({ address });
  return !code || code.startsWith("0xef0100");
}

const alchemyURL = alchemyChains.get(mainnet.id)?.rpcUrls.alchemy.http[0];
export const client = createPublicClient({
  chain: mainnet,
  transport: alchemyURL ? fallback([multicall3(http(`${alchemyURL}/${alchemyAPIKey}`)), http()]) : http(),
});

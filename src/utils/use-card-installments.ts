import { useQuery } from "@tanstack/react-query";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import MAX_INSTALLMENTS from "@exactly/common/max-installments";

import useMarkets from "./use-markets";

export default function useCardInstallments() {
  const { markets } = useMarkets();
  const { data: remembered } = useQuery<number>({ queryKey: ["settings", "installments"] });
  const market = markets?.find(({ market: address }) => address === marketUSDCAddress);
  const max = market ? Math.min(MAX_INSTALLMENTS, market.maxFuturePools - 1) : MAX_INSTALLMENTS;
  return { max, last: Math.min(remembered ?? 1, max) };
}

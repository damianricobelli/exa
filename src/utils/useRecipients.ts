import { useCallback } from "react";

import { useQuery } from "@tanstack/react-query";

import { sentOfframpsKey, type Payee, type SentOfframp } from "./offramp";
import useAccount from "./useAccount";
import exa from "./wagmi/exa";

import type { ActivityItem } from "./queryClient";

export default function useRecipients() {
  const { address: account } = useAccount();
  const { address: exaAccount } = useAccount({ config: exa });
  const { data: sent } = useQuery<SentOfframp[] | undefined>({ queryKey: sentOfframpsKey(exaAccount) });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", exaAccount] });
  const { data: saved } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "saved", account] });
  const { data: recent } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "recent", account] });
  return useCallback(
    (item: ActivityItem): Recipient | undefined => {
      if (item.type !== "sent") return;
      const { offramp, receiver } = item;
      const payee =
        offramp &&
        payees?.find(
          ({ currency, destination }) => currency === offramp.currency && destination === offramp.destination,
        );
      if (payee) return { name: payee.name, payee };
      const address = receiver.toLowerCase();
      const transfer = sent?.find((entry) => entry.address.toLowerCase() === address);
      if (transfer) return { name: transfer.name, contact: transfer.contact };
      const name = [...(saved ?? []), ...(recent ?? [])].find(
        (entry) => entry.ens && entry.address.toLowerCase() === address,
      )?.ens;
      return name ? { name } : undefined;
    },
    [payees, recent, saved, sent],
  );
}

type Contact = { address: string; ens: string };

type Recipient = { contact?: string; name: string; payee?: Payee };

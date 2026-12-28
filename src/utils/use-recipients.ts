import { useCallback } from "react";

import { useQuery } from "@tanstack/react-query";

import { sentOfframpsKey, type Payee, type SentOfframp } from "./offramp";
import useAccount from "./use-account";
import { payeeId } from "./use-contacts";
import exa from "./wagmi/exa";

import type { ActivityItem } from "./query-client";

export default function useRecipients() {
  const { address: account } = useAccount();
  const { address: exaAccount } = useAccount({ config: exa });
  const { data: sent } = useQuery<SentOfframp[] | undefined>({ queryKey: sentOfframpsKey(exaAccount) });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", exaAccount] });
  const { data: saved } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "saved", account] });
  const { data: recent } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "recent", account] });
  const { data: people } = useQuery<Person[] | undefined>({ queryKey: ["contacts", "people", exaAccount] });
  return useCallback(
    (item: ActivityItem): Recipient | undefined => {
      if (item.type !== "sent") return;
      const { offramp, receiver } = item;
      const payee =
        offramp &&
        payees?.find(
          ({ currency, destination }) => currency === offramp.currency && destination === offramp.destination,
        );
      const address = receiver.toLowerCase();
      function named(id: string | undefined) {
        return people?.find(({ accounts }) => accounts.some((entry) => entry.toLowerCase() === id?.toLowerCase()))
          ?.name;
      }
      if (payee) return { name: named(payeeId(payee.currency, payee.destination)) ?? payee.name, payee };
      if (offramp?.name) return { name: offramp.name };
      const transfer = sent?.find((entry) => entry.address.toLowerCase() === address);
      if (transfer) return { name: named(transfer.contact) ?? transfer.name, contact: transfer.contact };
      const name =
        named(address) ??
        [...(saved ?? []), ...(recent ?? [])].find((entry) => entry.ens && entry.address.toLowerCase() === address)
          ?.ens;
      return name ? { name } : undefined;
    },
    [payees, people, recent, saved, sent],
  );
}

type Contact = { address: string; ens: string };

type Recipient = { contact?: string; name: string; payee?: Payee };

type Person = { accounts: string[]; name?: string };

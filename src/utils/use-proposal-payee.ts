import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";
import { isAddressEqual } from "viem";

import ProposalType, { decodeWithdraw } from "@exactly/common/proposal-type";

import { formatFiat, sentOfframpsKey, type SentOfframp } from "./offramp";
import parseAmount from "./parse-amount";
import useAccount from "./use-account";

import type { Hex } from "viem";

export default function useProposalPayee(proposal: undefined | { data: Hex; proposalType: number }) {
  const { address } = useAccount();
  const {
    i18n: { language },
  } = useTranslation();
  const { data: sent } = useQuery<SentOfframp[]>({ queryKey: sentOfframpsKey(address) });
  const { data: saved } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "saved", address] });
  const { data: recent } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "recent", address] });
  if (!proposal || !withdrawals.has(proposal.proposalType)) return;
  const receiver = decodeWithdraw(proposal.data);
  const offramp = sent?.find((item) => isAddressEqual(item.address, receiver));
  if (offramp) {
    return { name: offramp.name, amount: formatFiat(parseAmount(offramp.amount), language, offramp.currency) };
  }
  const contact = [...(saved ?? []), ...(recent ?? [])].find(
    (item) => item.ens && item.address.toLowerCase() === receiver.toLowerCase(),
  );
  return contact && { name: contact.ens, amount: undefined };
}

type Contact = { address: string; ens: string };

const withdrawals = new Set<number>([ProposalType.Redeem, ProposalType.Withdraw]);

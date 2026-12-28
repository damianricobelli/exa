import { decodeEventLog, encodeEventTopics, isAddressEqual } from "viem";

import { proposalManagerAbi } from "@exactly/common/generated/hooks";

import type { Address, Hex } from "viem";

type Receipt = {
  blockNumber: bigint;
  logs: readonly { address: Address; data: Hex; topics: readonly Hex[] }[];
};

const [topic] = encodeEventTopics({ abi: proposalManagerAbi, eventName: "Proposed" });

export default function decodeProposal(receipt: Receipt, account: Address, manager: Address | undefined) {
  return decodeProposals([receipt], account, manager)[0];
}

export function decodeProposals(receipts: readonly Receipt[], account: Address, manager: Address | undefined) {
  return receipts
    .flatMap(({ blockNumber, logs }) => logs.map((log) => ({ ...log, since: blockNumber })))
    .flatMap(({ address: proposalManager, data, since, topics: [signature, ...rest] }) => {
      if (signature !== topic || !manager || !isAddressEqual(proposalManager, manager)) return [];
      try {
        return [
          {
            ...decodeEventLog({ abi: proposalManagerAbi, eventName: "Proposed", data, topics: [signature, ...rest] })
              .args,
            proposalManager,
            since,
          },
        ];
      } catch {
        return [];
      }
    })
    .filter((proposal) => isAddressEqual(proposal.account, account));
}

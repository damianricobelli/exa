import { skipToken, useQuery } from "@tanstack/react-query";
import { encodeEventTopics, formatLog, isAddressEqual, numberToHex, pad, parseEventLogs, zeroAddress } from "viem";
import { toCoinType } from "viem/ens";

import chain from "@exactly/common/generated/chain";
import { marketAbi } from "@exactly/common/generated/hooks";

import { client, ensName, isPortable } from "./ens-options";
import publicClient from "./public-client";
import useAccount from "./use-account";
import useMarkets from "./use-markets";

import type { ActivityItem } from "./query-client";

export default function useSender(
  { amount, currency, id }: Extract<ActivityItem, { type: "received" }>,
  activity?: ActivityItem[],
) {
  const { address: account } = useAccount();
  const { markets } = useMarkets();
  const found = markets?.find(({ assetSymbol }) => assetSymbol === currency);
  const market = found && { asset: found.asset, decimals: found.decimals, market: found.market };
  let previous: string | undefined;
  for (const entry of activity ?? []) {
    if (entry.type !== "received" || entry.currency !== currency || position(entry.id) >= position(id)) continue;
    if (!previous || position(previous) < position(entry.id)) previous = entry.id;
  }
  const { data: sender, isLoading } = useQuery({
    queryKey: ["sender", id, amount, account, market, previous],
    queryFn:
      account && market && activity
        ? async () => {
            const from = previous ? position(previous) : 0n;
            const to = position(id);
            const raw = await publicClient.request({
              method: "eth_getLogs",
              params: [
                {
                  address: [market.asset, market.market],
                  topics: [
                    (["Transfer", "Deposit"] as const).map(
                      (eventName) => encodeEventTopics({ abi: marketAbi, eventName })[0],
                    ),
                    null,
                    pad(account),
                  ],
                  fromBlock: numberToHex(from >> 32n),
                  toBlock: numberToHex(to >> 32n),
                },
              ],
            });
            const logs = parseEventLogs({
              abi: marketAbi,
              strict: true,
              logs: raw.map((log) => formatLog(log)),
            }).filter((log) => order(log) < to);
            const deposit = logs.findLast(
              (log) => log.eventName === "Deposit" && isAddressEqual(log.address, market.market),
            );
            const [transfer, ...rest] = logs.filter(
              (log): log is Extract<(typeof logs)[number], { eventName: "Transfer" }> =>
                log.eventName === "Transfer" &&
                isAddressEqual(log.address, market.asset) &&
                order(log) > (deposit ? order(deposit) : from),
            );
            if (
              !transfer ||
              rest.length > 0 ||
              isAddressEqual(transfer.args.from, zeroAddress) ||
              Number(transfer.args.amount) / 10 ** market.decimals !== amount
            ) {
              return null;
            }
            const { logs: receipt } = await publicClient.getTransactionReceipt({ hash: transfer.transactionHash });
            const events = parseEventLogs({
              abi: marketAbi,
              eventName: ["Transfer", "Withdraw", "WithdrawAtMaturity", "Borrow", "BorrowAtMaturity"],
              logs: receipt,
            });
            if (
              events.some((log) =>
                log.eventName === "Transfer"
                  ? isAddressEqual(log.args.from, account)
                  : log.eventName === "Withdraw" && isAddressEqual(log.args.owner, account),
              )
            ) {
              return null;
            }
            if (!isAddressEqual(transfer.args.from, market.market)) return transfer.args.from;
            const [source, ...others] = events.flatMap((log) =>
              log.eventName === "Transfer" ||
              !isAddressEqual(log.address, market.market) ||
              !isAddressEqual(log.args.receiver, account)
                ? []
                : [
                    log.eventName === "Withdraw" || log.eventName === "WithdrawAtMaturity"
                      ? log.args.owner
                      : log.args.borrower,
                  ],
            );
            return source && others.length === 0 && !isAddressEqual(source, account) ? source : null;
          }
        : skipToken,
    staleTime: ({ state }) => (state.data === null ? 60_000 : Infinity),
    meta: { warnError: () => true },
  });
  const { data: name } = useQuery({
    queryKey: ["ens", "primary", sender, chain.id],
    queryFn: sender
      ? async () => {
          const primary =
            (await client.getEnsName({ address: sender, coinType: toCoinType(chain.id) })) ??
            ((await isPortable(sender)) ? await client.getEnsName({ address: sender }) : null);
          return primary && ensName(primary) === primary ? primary : null;
        }
      : skipToken,
    meta: { warnError: () => true },
    retry: false,
    staleTime: 60_000,
  });
  return { loading: isLoading, name, sender };
}

function position(id: string) {
  const [, block = "0", , index = "0"] = id.split(":");
  return order({ blockNumber: BigInt(block), logIndex: Number(index) });
}

function order({ blockNumber, logIndex }: { blockNumber: bigint; logIndex: number }) {
  return (blockNumber << 32n) + BigInt(logIndex);
}

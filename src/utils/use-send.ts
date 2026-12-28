import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { startSpan } from "@sentry/react-native";
import { hashKey, queryOptions, skipToken, useQuery } from "@tanstack/react-query";
import { useSendCalls } from "wagmi";

import chain from "@exactly/common/generated/chain";

import queryClient from "./query-client";
import { classifyError } from "./report-error";
import { toast } from "./toast";
import exa from "./wagmi/exa";
import waitForCalls, { UO_MAGIC_ID } from "./wait-for-calls";

import type { Spend } from "./lifi";
import type { Span } from "@sentry/react-native";
import type { Address, Hex } from "viem";

export default function useSend(chainId: number, { key, spend }: { key?: readonly unknown[]; spend?: Spend } = {}) {
  const { t } = useTranslation();
  const mountId = useId();
  const queryKey = ["send", chainId, ...(key ?? [mountId])];
  const { data: submitted } = useQuery<null | string>({ queryKey, queryFn: skipToken });
  const [bundle, setBundle] = useState(submitted);
  if (submitted && submitted !== bundle) setBundle(submitted);
  const status = useQuery(statusOptions(bundle));
  const { mutateAsync } = useSendCalls();
  async function sendCalls(
    calls: readonly { data?: Hex; to: Address; value?: bigint }[],
    {
      capabilities,
      onFailure,
      onSent,
      parent,
    }: {
      capabilities?: { deadline?: number; nonceKey?: Hex; operation?: unknown };
      onFailure?: (id: string) => void;
      onSent?: (id: string) => void;
      parent?: Span;
    } = {},
  ) {
    let id = queryClient.getQueryData<null | string>(queryKey);
    if (!id) {
      setBundle(null);
      const inflightKey = hashKey(queryKey);
      let pending = inflight.get(inflightKey);
      if (!pending) {
        const send = () =>
          mutateAsync({
            chainId,
            calls,
            capabilities: spend || capabilities ? { ...(spend && { spend }), ...capabilities } : undefined,
          });
        pending = (
          parent
            ? startSpan({ name: "wallet.send", op: "wallet.send", parentSpan: parent }, (span) =>
                send().catch((error: unknown) => {
                  const { bundleCancelled, passkeyCancelled, walletRejected } = classifyError(error);
                  if (bundleCancelled || passkeyCancelled || walletRejected) {
                    span.setStatus({ code: 2, message: "cancelled" });
                  }
                  throw error;
                }),
              )
            : send()
        )
          .then((result) => {
            queryClient.setQueryData(queryKey, result.id);
            onSent?.(result.id);
            return result.id;
          })
          .catch((error: unknown) => {
            if (classifyError(error).biometric) {
              toast.error(t("Turn on Face ID or Touch ID in your phone's Settings to confirm."));
            }
            throw error;
          })
          .finally(() => inflight.delete(inflightKey));
        inflight.set(inflightKey, pending);
      }
      id = await pending;
      setBundle(id);
    }
    const result = await (parent
      ? startSpan({ name: "wallet.receipt", op: "wallet.receipt", parentSpan: parent }, async (span) => {
          const outcome = await queryClient.query(statusOptions(id));
          if (outcome.status !== "success") span.setStatus({ code: 2, message: "internal_error" });
          return outcome;
        })
      : queryClient.query(statusOptions(id)));
    if (result.status !== "success") {
      onFailure?.(id);
      throw new Error("failed to send");
    }
    return result.receipts?.[0];
  }
  const ownerSent = bundle ? chainId !== chain.id && !bundle.endsWith(UO_MAGIC_ID.slice(2)) : undefined;
  return { sendCalls, submitted, status, queryKey, ownerSent };
}

const inflight = new Map<string, Promise<string>>();

function statusOptions(id?: null | string) {
  return queryOptions({
    queryKey: ["send", "status", id],
    queryFn: id
      ? async () => {
          const result = await waitForCalls(exa, id);
          queryClient.setQueriesData({ queryKey: ["send"], predicate: ({ state }) => state.data === id }, null);
          return result;
        }
      : skipToken,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}

import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import estimate from "../../utils/estimate";
import { display } from "../../utils/precision";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import useConfirmTitle from "../../utils/use-confirm-title";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import TransactionDetails from "../shared/transaction-details";
import TransferSteps from "../shared/transfer-steps";

import type { Token } from "@lifi/sdk";

export default function SwapStatus({
  chainId,
  duration,
  fee,
  fromAmount,
  fromToken,
  hash,
  network,
  onClose,
  state,
  toAmount,
  toToken,
  unlock,
}: {
  chainId: number;
  duration?: number;
  fee?: string;
  fromAmount: bigint;
  fromToken: Token;
  hash?: string;
  network?: string;
  onClose: () => void;
  state: "crossing" | "done" | "failed" | "queued" | "signing";
  toAmount: bigint;
  toToken: Token;
  unlock?: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const confirmTitle = useConfirmTitle();
  const router = useRouter();
  const from = `${display(fromAmount, fromToken.decimals, language)} ${fromToken.symbol}`;
  const to = `${display(toAmount, toToken.decimals, language)} ${toToken.symbol}`;
  function leave() {
    queryClient.invalidateQueries({ queryKey: ["swap"] }).catch(reportError);
    onClose();
  }
  return (
    <StatusView
      state={state === "done" || state === "failed" ? state : "active"}
      title={
        state === "done"
          ? t("You converted {{amount}}", { amount: from })
          : state === "failed"
            ? t("The conversion didn't go through")
            : t("Converting {{amount}}", { amount: from })
      }
      note={
        state === "failed"
          ? t("Your money is still in your account.")
          : state === "done"
            ? t("You received about {{amount}}", { amount: to })
            : t("You receive about {{amount}}", { amount: to })
      }
      onClose={leave}
      footer={
        state !== "signing" &&
        state !== "crossing" && (
          <Button
            onPress={() => {
              if (state === "queued") {
                queryClient.invalidateQueries({ queryKey: ["swap"] }).catch(reportError);
                router.dismissTo("/pending-proposals");
              } else leave();
            }}
          >
            <Button.Label>
              {state === "queued" ? t("Follow the conversion") : state === "failed" ? t("Try again") : t("Done")}
            </Button.Label>
          </Button>
        )
      }
    >
      {(state === "signing" || state === "crossing") && (
        <Steps
          steps={[
            { state: state === "crossing" ? "done" : "active", title: confirmTitle },
            {
              state: state === "crossing" ? "active" : "todo",
              title: t("Conversion"),
              detail: network
                ? duration
                  ? t("Arrives on {{network}} in about {{minutes}} min", {
                      minutes: estimate(duration).minutes,
                      network,
                    })
                  : t("Arrives on {{network}} in a few minutes", { network })
                : undefined,
            },
            { state: "todo", title: t("{{amount}} in your account", { amount: to }) },
          ]}
        />
      )}
      {state === "queued" && (
        <TransferSteps
          hold="active"
          unlock={unlock}
          delivery={{ state: "todo", title: t("{{amount}} in your account", { amount: to }) }}
        />
      )}
      {state === "done" && <TransactionDetails chainId={chainId} destination={network} fee={fee} hash={hash} />}
    </StatusView>
  );
}

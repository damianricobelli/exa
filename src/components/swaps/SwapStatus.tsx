import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import estimate from "../../utils/estimate";
import { display } from "../../utils/precision";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import StatusView from "../shared/StatusView";
import Steps from "../shared/Steps";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import TransactionDetails from "../shared/TransactionDetails";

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
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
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
            { state: state === "crossing" ? "done" : "active", title: t("Confirm with your passkey") },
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
        <Steps
          steps={[
            { state: "done", title: t("Confirmed with your passkey") },
            { state: "active", title: t("Security wait"), detail: t("About 1 minute. You can close the app.") },
            { state: "todo", title: t("{{amount}} in your account", { amount: to }) },
          ]}
        />
      )}
      {state === "done" && (
        <TransactionDetails chainId={chainId} fee={fee} hash={hash}>
          <Term label={t("You receive")} value={to} />
        </TransactionDetails>
      )}
    </StatusView>
  );
}

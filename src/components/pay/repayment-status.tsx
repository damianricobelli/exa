import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import formatDate from "../../utils/format-date";
import usd from "../../utils/usd";
import useConfirmTitle from "../../utils/use-confirm-title";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import TransactionDetails from "../shared/transaction-details";
import TransferSteps from "../shared/transfer-steps";

export default function RepaymentStatus({
  amount,
  chainId,
  currency,
  fee,
  maturity,
  onClose,
  repayAssets,
  state,
  unlock,
}: {
  amount: number;
  chainId: number;
  currency?: string;
  fee?: string;
  maturity: bigint;
  onClose: () => void;
  repayAssets: bigint;
  state: "done" | "failed" | "queued" | "signing";
  unlock?: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const confirmTitle = useConfirmTitle();
  const router = useRouter();
  const paid = usd(Number(repayAssets) / 1e6, language);
  const date = formatDate(Number(maturity) * 1000, language, { month: "long", day: "numeric" });
  return (
    <StatusView
      state={state === "done" || state === "failed" ? state : "active"}
      title={
        state === "done"
          ? t("You paid {{amount}}", { amount: paid })
          : state === "failed"
            ? t("The payment didn't go through")
            : t("Paying {{amount}}", { amount: paid })
      }
      note={
        state === "failed"
          ? t("Nothing was charged. Your money is still in your account.")
          : t("Installment due {{date}}", { date })
      }
      onClose={onClose}
      footer={
        state !== "signing" && (
          <Button
            onPress={() => {
              if (state === "queued") router.navigate("/pending-proposals");
              else onClose();
            }}
          >
            <Button.Label>
              {state === "queued" ? t("Follow the payment") : state === "failed" ? t("Try again") : t("Done")}
            </Button.Label>
          </Button>
        )
      }
    >
      {state === "queued" && (
        <TransferSteps hold="active" unlock={unlock} delivery={{ state: "todo", title: t("Installment paid") }} />
      )}
      {state === "signing" && (
        <Steps
          steps={[
            { state: "active", title: confirmTitle },
            { state: "todo", title: t("Exa's required wait") },
            { state: "todo", title: t("Installment paid") },
          ]}
        />
      )}
      {state === "done" && (
        <TransactionDetails chainId={chainId} fee={fee}>
          {currency && currency !== "USDC" && (
            <View>
              <Term
                label={t("You paid with")}
                value={`${amount.toLocaleString(language, { maximumFractionDigits: 8 })} ${currency}`}
              />
            </View>
          )}
        </TransactionDetails>
      )}
    </StatusView>
  );
}

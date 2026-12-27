import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import formatDate from "../../utils/formatDate";
import usd from "../../utils/usd";
import StatusView from "../shared/StatusView";
import Steps from "../shared/Steps";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import TransactionDetails from "../shared/TransactionDetails";

export default function RepaymentStatus({
  amount,
  chainId,
  currency,
  fee,
  maturity,
  onClose,
  repayAssets,
  state,
}: {
  amount: number;
  chainId: number;
  currency?: string;
  fee?: string;
  maturity: bigint;
  onClose: () => void;
  repayAssets: bigint;
  state: "done" | "failed" | "queued" | "signing";
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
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
      {(state === "signing" || state === "queued") && (
        <Steps
          steps={[
            { state: state === "queued" ? "done" : "active", title: t("Confirm with your passkey") },
            {
              state: state === "queued" ? "active" : "todo",
              title: t("Security wait"),
              detail: state === "queued" ? t("About 1 minute. You can close the app.") : undefined,
            },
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

import React from "react";
import { useTranslation } from "react-i18next";

import useConfirmTitle from "../../utils/use-confirm-title";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";

export default function BridgeStatus({
  amount,
  delivered,
  detail,
  external,
  network,
  onClose,
  state,
}: {
  amount: string;
  delivered: boolean;
  detail?: string;
  external: boolean;
  network?: string;
  onClose: () => void;
  state: "error" | "pending" | "success";
}) {
  const { t } = useTranslation();
  const confirmTitle = useConfirmTitle();
  const failed = state === "error";
  const done = state === "success" && delivered;
  return (
    <StatusView
      state={failed ? "failed" : done ? "done" : "active"}
      title={failed ? t("The deposit didn't go through") : done ? t("Deposit received") : t("Depositing")}
      note={
        failed
          ? external
            ? t("Your money is still in your wallet.")
            : t("Your money is still in your account.")
          : amount
      }
      onClose={onClose}
      footer={
        state !== "pending" && (
          <Button variant="secondary" onPress={onClose}>
            <Button.Label>{failed ? t("Back") : t("View activity")}</Button.Label>
          </Button>
        )
      }
    >
      {!failed && (
        <Steps
          steps={[
            {
              title: external ? t("Confirm in your wallet") : confirmTitle,
              detail: state === "pending" ? detail : undefined,
              state: state === "pending" ? "active" : "done",
            },
            {
              title: t("Delivered on {{network}}", { network }),
              detail:
                state === "success" && !delivered
                  ? t("It can take up to 10 minutes. You can close the app.")
                  : undefined,
              state: state === "pending" ? "todo" : delivered ? "done" : "active",
            },
          ]}
        />
      )}
    </StatusView>
  );
}

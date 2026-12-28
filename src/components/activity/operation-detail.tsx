import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { CircleAlert } from "../../generated/icons/circle-alert";
import { Hourglass } from "../../generated/icons/hourglass";
import { present } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import Spinner from "../shared/spinner";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { Operation } from "../../utils/use-proposal-operation";

export default function OperationDetail({ operation }: { operation: Operation }) {
  const { t } = useTranslation();
  const { action, held, onDismiss, state, steps, subject } = operation;
  return (
    <View className="gap-6 px-5 pt-7">
      <View className="items-center gap-3" role="status">
        <View className="size-18 items-center justify-center rounded-full bg-surface">
          {state === "failed" ? (
            <CircleAlert size={34} className="text-danger" />
          ) : state === "late" ? (
            <Hourglass size={32} />
          ) : (
            <Spinner size="lg" className="text-link" />
          )}
        </View>
        <Text emphasized title className="text-center tabular-nums">
          {action}
        </Text>
        {!action.includes(subject) && (
          <Text subHeadline className="text-center text-muted">
            {subject}
          </Text>
        )}
      </View>
      <Steps steps={steps} />
      <Text footnote className="text-muted">
        {state === "failed"
          ? t("Your money is still yours. Contact support if you don't see it in your balance.")
          : state === "late"
            ? t("You don't need to do anything. Don't send it again, it could go out twice.")
            : held
              ? t(
                  "Exa holds every withdrawal of your collateral for about 1 minute, then it goes out on its own. You can close the app.",
                )
              : t("It finishes on its own. You can close the app.")}
      </Text>
      {(state === "failed" || state === "late") && (
        <View className="gap-2">
          <Button
            variant="secondary"
            onPress={() => {
              present().catch(reportError);
            }}
          >
            <Button.Label>{t("Contact support")}</Button.Label>
          </Button>
          {onDismiss && (
            <Button variant="ghost" onPress={onDismiss}>
              <Button.Label>{t("Remove from the list")}</Button.Label>
            </Button>
          )}
        </View>
      )}
    </View>
  );
}

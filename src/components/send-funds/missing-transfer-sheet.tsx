import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useMutation } from "@tanstack/react-query";

import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { APIError, deleteExternalAccount } from "../../utils/server";
import useBack from "../../utils/use-back";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function MissingTransferSheet({
  contactId,
  currency,
  provider,
  open,
}: {
  contactId: string;
  currency: string;
  open: boolean;
  provider: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();

  const remove = useMutation({
    mutationFn: deleteExternalAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      router.replace({ pathname: "/send-funds/new-recipient", params: { currency, provider } });
    },
    meta: {
      toast: (error) => [
        error instanceof APIError && error.text === "withdrawal in progress"
          ? t("Can't delete this contact while a withdrawal is in progress.")
          : t("Couldn't delete the contact. Please try again."),
      ],
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text === "withdrawal in progress")) reportError(error);
    },
  });

  function cancel() {
    back(() => {
      router.replace("/send-funds");
    });
  }

  return (
    <InfoSheet open={open} title={t("We can't load this contact")} onClose={cancel}>
      <Text subHeadline>
        {t(
          "The transfer details saved for this contact aren't available. To send to them, delete the contact and add their account details again.",
        )}
      </Text>
      <View className="gap-2">
        <Button
          variant="danger"
          loading={remove.isPending}
          onPress={() => {
            remove.mutate(contactId);
          }}
        >
          <Button.Label>{t("Delete contact")}</Button.Label>
        </Button>
        <Button variant="secondary" onPress={cancel}>
          <Button.Label>{t("Cancel")}</Button.Label>
        </Button>
      </View>
    </InfoSheet>
  );
}

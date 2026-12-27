import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { useMutation } from "@tanstack/react-query";

import { Trash2 } from "../../generated/icons/Trash2";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { APIError, deleteExternalAccount } from "../../utils/server";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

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
        { duration: 3000 },
      ],
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text === "withdrawal in progress")) reportError(error);
    },
  });

  function cancel() {
    if (router.canGoBack()) router.back();
    else router.replace("/send-funds");
  }

  return (
    <ModalSheet open={open} onClose={cancel} dismissible={false}>
      <View className="gap-10 bg-background">
        <View className="gap-6 pt-10 px-6">
          <Text emphasized headline>
            {t("We can't load this contact")}
          </Text>
          <Text subHeadline className="text-muted">
            {t(
              "The transfer details saved for this contact aren't available. To send to them, delete the contact and add their account details again.",
            )}
          </Text>
        </View>
        <View className="gap-4 px-6">
          <Button
            variant="danger"
            disabled={remove.isPending}
            loading={remove.isPending}
            onPress={() => {
              remove.mutate(contactId);
            }}
          >
            <Button.Label>{t("Delete contact")}</Button.Label>
          </Button>
          <Text emphasized footnote className="text-center text-link active:opacity-70" onPress={cancel}>
            {t("Cancel")}
          </Text>
        </View>
      </View>
    </ModalSheet>
  );
}

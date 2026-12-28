import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import logout, { hasBanks } from "../../utils/logout";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { reload, settle } from "../../utils/update";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { AuthMethod } from "../../utils/query-client";

export default function LogoutSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  const { data: method } = useQuery<AuthMethod>({ queryKey: ["method"] });
  return (
    <InfoSheet open={open} title={t("Log out?")} onClose={onClose}>
      <Text footnote className="text-muted">
        {method === "siwe" ? t("You'll need your wallet to come back.") : t("You'll need your passkey to come back.")}
        {open && hasBanks() && ` ${t("The bank accounts you saved on this device will be deleted.")}`}
      </Text>
      <View className="gap-2">
        <Button
          variant="secondary"
          onPress={() => {
            const idle = queryClient.isMutating() === 0;
            onClose();
            logout({ forget: true })
              .then(async () => {
                if (!idle) return;
                await settle();
                if (!queryClient.getQueryData(["credential"])) await reload("/(auth)");
              })
              .catch(reportError);
          }}
        >
          <Button.Label className="text-danger">{t("Log out")}</Button.Label>
        </Button>
        <Button variant="secondary" onPress={onClose}>
          <Button.Label>{t("Stay in Exa")}</Button.Label>
        </Button>
      </View>
    </InfoSheet>
  );
}

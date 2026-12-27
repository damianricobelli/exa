import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import logout from "../../utils/logout";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { reload, settle } from "../../utils/update";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function LogoutSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Log out?")} onClose={onClose}>
      <Text footnote className="text-muted">
        {t("You'll need your passkey to come back.")}
      </Text>
      <View className="gap-2">
        <Button
          variant="secondary"
          onPress={() => {
            const idle = queryClient.isMutating() === 0;
            onClose();
            logout()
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

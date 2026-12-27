import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Check } from "../../generated/icons/Check";
import Blocky from "../shared/Blocky";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function ContactSheet({
  contact,
  onClose,
  onDelete,
}: {
  contact?: { address: string; ens: string };
  onClose: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={!!contact} onClose={onClose}>
      <SafeView className="bg-background px-6 pt-10">
        <View className="gap-6">
          <Text emphasized headline>
            {t("Edit contact")}
          </Text>
          {contact && (
            <View className="flex-row gap-2 items-center">
              <View className="rounded-full overflow-hidden">
                <Blocky seed={contact.address} />
              </View>
              <View className="gap-1 flex-1">
                {!!contact.ens && <Text title3>{contact.ens}</Text>}
                <Text footnote className="text-muted font-mono">
                  {contact.address}
                </Text>
              </View>
            </View>
          )}
          <View className="gap-5 pt-3">
            <Button onPress={onClose}>
              <Button.Label>{t("Done")}</Button.Label>
            </Button>
            <Text
              emphasized
              footnote
              className="text-center text-danger active:opacity-70"
              role="button"
              aria-label={t("Delete contact")}
              onPress={onDelete}
            >
              {t("Delete contact")}
            </Text>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}

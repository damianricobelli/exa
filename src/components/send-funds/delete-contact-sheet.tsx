import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { Contact } from "../../utils/use-contacts";

export default function DeleteContactSheet({
  contact,
  onClose,
  onDelete,
  open,
}: {
  contact: Contact;
  onClose: () => void;
  onDelete: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Delete {{name}}?", { name: contact.name })} onClose={onClose}>
      <Text subHeadline>{t("Your past sends stay in your activity.")}</Text>
      <View className="gap-2">
        <Button variant="danger" onPress={onDelete}>
          <Button.Label>{t("Delete contact")}</Button.Label>
        </Button>
        <Button variant="secondary" onPress={onClose}>
          <Button.Label>{t("Keep it")}</Button.Label>
        </Button>
      </View>
    </InfoSheet>
  );
}

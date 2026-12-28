import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Dialog } from "heroui-native/dialog";

import Button from "./styled-button";
import useCover from "../../utils/use-cover";

export default function ErrorDialog({
  action,
  description,
  onClose,
  onContact,
  open,
  secondary,
  title,
}: {
  action?: Action;
  description: string;
  onClose: () => void;
  onContact?: () => void;
  open: boolean;
  secondary?: Action;
  title: string;
}) {
  const { t } = useTranslation();
  useCover(open);
  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-6 rounded-3xl bg-background p-6">
          <View className="shrink gap-2">
            <Dialog.Title className="font-semibold text-headline text-foreground">{title}</Dialog.Title>
            <ScrollView className="max-h-80 grow-0">
              <Dialog.Description className="font-normal text-subheadline text-muted">{description}</Dialog.Description>
            </ScrollView>
          </View>
          <View className="gap-2">
            {action && (
              <Button onPress={action.onPress}>
                <Button.Label>{action.label}</Button.Label>
              </Button>
            )}
            {secondary && (
              <Button variant="secondary" onPress={secondary.onPress}>
                <Button.Label>{secondary.label}</Button.Label>
              </Button>
            )}
            {onContact && (
              <Button variant="secondary" onPress={onContact}>
                <Button.Label>{t("Contact support")}</Button.Label>
              </Button>
            )}
            <Button variant="ghost" onPress={onClose}>
              <Button.Label>{t("Close")}</Button.Label>
            </Button>
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}

export type Action = { label: string; onPress: () => void };

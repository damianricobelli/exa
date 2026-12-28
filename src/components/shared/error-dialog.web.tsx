import React, { type ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import { AlertDialog } from "@heroui/react/alert-dialog";

import Button from "./styled-button";
import useCover from "../../utils/use-cover";

import type NativeDialog from "./error-dialog";

export default function ErrorDialog({
  action,
  description,
  onClose,
  onContact,
  open,
  secondary,
  title,
}: ComponentProps<typeof NativeDialog>) {
  const { t } = useTranslation();
  useCover(open);
  return (
    <AlertDialog.Backdrop
      isOpen={open}
      isDismissable
      isKeyboardDismissDisabled={false}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AlertDialog.Container placement="center">
        <AlertDialog.Dialog className="max-w-90 gap-6 rounded-3xl bg-background p-6 shadow-none">
          <AlertDialog.Header>
            <AlertDialog.Heading className="font-semibold text-headline text-foreground">{title}</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body className="p-0 font-normal text-subheadline text-muted">{description}</AlertDialog.Body>
          <AlertDialog.Footer className="flex-col items-stretch gap-2">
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
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}

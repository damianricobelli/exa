import React from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";

import { setStringAsync } from "expo-clipboard";

import Button from "./styled-button";
import { Share } from "../../generated/icons/share";
import openShare from "../../utils/open-share";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";

export default function ShareButton({
  disabled,
  label,
  message,
}: {
  disabled?: boolean;
  label: string;
  message: string;
}) {
  const { t } = useTranslation();
  async function share() {
    if (!supported) {
      await setStringAsync(message);
      toast.success(t("Copied!"));
      return;
    }
    await openShare({ message, title: label });
  }
  return (
    <Button
      variant="secondary"
      disabled={disabled}
      onPress={() => {
        share().catch((error: unknown) => {
          if (error instanceof Error && error.name === "AbortError") return;
          reportError(error);
        });
      }}
    >
      <Share size={20} />
      <Button.Label>{label}</Button.Label>
    </Button>
  );
}

const supported =
  Platform.OS !== "web" || ("canShare" in navigator ? navigator.canShare({ text: "" }) : "share" in navigator);

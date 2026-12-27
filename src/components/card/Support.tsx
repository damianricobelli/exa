import React, { useRef } from "react";
import { useTranslation } from "react-i18next";

import OnHidden from "./OnHidden";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Support({
  children,
  dismiss,
  message,
  onClose,
  open,
  title,
}: {
  children: string;
  dismiss?: string;
  message: string;
  onClose: () => void;
  open: boolean;
  title: string;
}) {
  const { t } = useTranslation();
  const messageRef = useRef<null | string>(null);
  return (
    <InfoSheet open={open} title={title} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {children}
      </Text>
      <Button
        className="mt-2"
        onPress={() => {
          messageRef.current = message;
          onClose();
        }}
      >
        <Button.Label>{t("Talk to support")}</Button.Label>
      </Button>
      {!!dismiss && (
        <Button variant="secondary" className="-mt-1" onPress={onClose}>
          <Button.Label>{dismiss}</Button.Label>
        </Button>
      )}
      <OnHidden message={messageRef} />
    </InfoSheet>
  );
}

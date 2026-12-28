import React from "react";
import { useTranslation } from "react-i18next";

import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function NetworkSheet({
  compatible,
  name,
  onClose,
  open,
}: {
  compatible?: boolean;
  name?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Network unavailable")} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {compatible
          ? t("Sending from {{network}} isn’t supported yet.", { network: name })
          : t("The address you entered doesn’t support the {{network}} network.", { network: name })}
      </Text>
      <Button className="mt-2" onPress={onClose}>
        <Button.Label>{t("Choose another network")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}

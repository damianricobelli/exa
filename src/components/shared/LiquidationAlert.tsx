import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import InfoAlert from "./InfoAlert";
import TopicSheet from "./TopicSheet";

export default function LiquidationAlert() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <InfoAlert
        variant="error"
        title={t("Some of your assets are at risk of being liquidated.")}
        actionText={t("Learn more")}
        onPress={() => {
          setOpen(true);
        }}
      />
      <TopicSheet
        open={open}
        topic="liquidation"
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

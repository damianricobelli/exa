import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import Support from "./Support";

export default function TimeoutSheet({
  failureCount,
  pending,
  signal = 0,
  submittedAt,
}: {
  failureCount: number;
  pending: boolean;
  signal?: number;
  submittedAt: number;
}) {
  const { t } = useTranslation();
  const { data: contacted } = useQuery<boolean>({ queryKey: ["settings", "card-support-contacted"] });
  const key = `${submittedAt}:${signal}`;
  const [dismissedKey, setDismissedKey] = useState<null | string>(null);
  return (
    <Support
      open={pending && failureCount >= 5 && dismissedKey !== key}
      title={t("Taking longer than usual")}
      message={t("Hi! I'm setting up my Exa Card and it's taking longer than expected. Could you check on its status?")}
      dismiss={t("Keep waiting")}
      onClose={() => {
        setDismissedKey(key);
      }}
    >
      {contacted
        ? t("We got your message and will reply soon. Your card is still being set up, keep the app open.")
        : t("Your card is still being set up. Keep the app open a little longer or write to us.")}
    </Support>
  );
}

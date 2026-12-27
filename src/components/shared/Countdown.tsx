import React from "react";
import { useTranslation } from "react-i18next";

import Text from "./Text";
import useNow from "../../utils/useNow";

export default function Countdown({ until }: { until: number }) {
  const { t } = useTranslation();
  const now = useNow(true, 1000, until);
  return (
    <Text className="text-muted tabular-nums" caption>
      {t("Updates in {{seconds}}s", { seconds: Math.max(0, Math.ceil((until - now) / 1000)) })}
    </Text>
  );
}

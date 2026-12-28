import React from "react";
import { useTranslation } from "react-i18next";

import useActivity from "../../utils/use-activity";
import LatestActivity from "../shared/latest-activity";

export default function LatestTransfers({ limit }: { limit?: number }) {
  const { t } = useTranslation();
  const { data: activity, isPending } = useActivity();
  return (
    <LatestActivity
      limit={limit}
      title={t("Latest transfers")}
      loading={isPending}
      activity={activity?.filter(({ type }) => type === "sent" || type === "received")}
    />
  );
}

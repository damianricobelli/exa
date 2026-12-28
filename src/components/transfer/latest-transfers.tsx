import React from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import LatestActivity from "../shared/latest-activity";

import type { ActivityItem } from "../../utils/query-client";

export default function LatestTransfers({ limit }: { limit?: number }) {
  const { t } = useTranslation();
  const { data: activity, isPending } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  return (
    <LatestActivity
      limit={limit}
      title={t("Latest transfers")}
      loading={isPending}
      activity={activity?.filter(({ type }) => type === "sent" || type === "received")}
    />
  );
}

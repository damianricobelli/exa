import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import Section from "./section";
import ActivityItemView from "../activity/activity-item";
import ActivitySheet from "../activity/activity-sheet";
import LoadingRow from "../activity/loading-row";
import Text from "../shared/text";

import type { ActivityItem } from "../../utils/query-client";

export default function LatestActivity({
  activity,
  columns,
  title,
  emptyComponent,
  limit = columns ? 8 : 4,
  loading = false,
}: {
  activity?: ActivityItem[];
  columns?: "home" | "purchases";
  emptyComponent?: React.ReactNode;
  limit?: number;
  loading?: boolean;
  title?: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <Section
      title={title ?? t("Activity")}
      action={activity?.length ? (title ? t("View all", { context: "items" }) : t("View all")) : undefined}
      onPress={() => {
        router.navigate("/activity");
      }}
    >
      {loading
        ? Array.from({ length: limit }, (_, index) => <LoadingRow key={index} />)
        : activity?.length
          ? activity.slice(0, limit).map((item) => <ActivityItemView key={item.id} columns={columns} item={item} />)
          : (emptyComponent ?? (
              <Text subHeadline className="px-5 text-muted">
                {t("Your deposits, purchases and transfers will show up here.")}
              </Text>
            ))}
      <ActivitySheet />
    </Section>
  );
}

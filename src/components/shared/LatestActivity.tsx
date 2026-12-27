import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import ActivityItemView from "../activity/ActivityItem";
import LoadingRow from "../activity/LoadingRow";
import Section from "./Section";
import Text from "../shared/Text";

import type { ActivityItem } from "../../utils/queryClient";

export default function LatestActivity({
  activity,
  title,
  emptyComponent,
  loading = false,
}: {
  activity?: ActivityItem[];
  emptyComponent?: React.ReactNode;
  loading?: boolean;
  title?: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <Section
      title={title ?? t("Activity")}
      action={activity?.length ? t("View all") : undefined}
      onPress={() => {
        router.push("/activity");
      }}
    >
      {loading
        ? Array.from({ length: 4 }, (_, index) => <LoadingRow key={index} isLast={index === 3} />)
        : activity?.length
          ? activity
              .slice(0, 4)
              .map((item, index, items) => (
                <ActivityItemView key={item.id} item={item} isLast={index === items.length - 1} />
              ))
          : (emptyComponent ?? (
              <Text subHeadline className="px-4 text-muted">
                {t("Your deposits, purchases and transfers will show up here.")}
              </Text>
            ))}
    </Section>
  );
}

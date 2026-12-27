import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import Section from "./Section";
import ActivityItemView from "../activity/ActivityItem";
import ActivitySheet from "../activity/ActivitySheet";
import LoadingRow from "../activity/LoadingRow";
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
      action={activity?.length ? (title ? t("View all", { context: "items" }) : t("View all")) : undefined}
      onPress={() => {
        router.push("/activity");
      }}
    >
      {loading
        ? Array.from({ length: 4 }, (_, index) => <LoadingRow key={index} />)
        : activity?.length
          ? activity.slice(0, 4).map((item) => <ActivityItemView key={item.id} item={item} />)
          : (emptyComponent ?? (
              <Text subHeadline className="px-5 text-muted">
                {t("Your deposits, purchases and transfers will show up here.")}
              </Text>
            ))}
      <ActivitySheet />
    </Section>
  );
}

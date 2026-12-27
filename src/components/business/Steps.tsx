import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import useSetupSteps, { type SetupStep } from "./useSetupSteps";
import { Check } from "../../generated/icons/Check";
import { CircleAlert } from "../../generated/icons/CircleAlert";
import { Hourglass } from "../../generated/icons/Hourglass";
import cn from "../../utils/cn";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import Spinner from "../shared/Spinner";
import Text from "../shared/Text";

export default function Steps({
  busy,
  onPress,
}: {
  busy?: SetupStep["id"];
  onPress: (step: SetupStep) => (() => void) | undefined;
}) {
  const { t } = useTranslation();
  return useSetupSteps().map((item, index) => {
    const { id, locked, step, subtitle, title } = item;
    if (step === undefined && !locked) return <RowSkeleton key={id} trailing={false} />;
    const done = step === "completed";
    const problem = step === "action" || step === "failed" || step === "unavailable";
    const press = locked || busy ? undefined : onPress(item);
    return (
      <Row
        key={id}
        disabled={locked}
        leading={
          <View className={cn("size-10 items-center justify-center rounded-full", done ? "bg-accent" : "bg-surface")}>
            {done ? (
              <Check size={20} className="text-accent-foreground" />
            ) : problem ? (
              <CircleAlert size={20} className="text-danger" />
            ) : step === "review" ? (
              <Hourglass size={20} />
            ) : (
              <Text subHeadline className="tabular-nums">
                {index + 1}
              </Text>
            )}
          </View>
        }
        title={title}
        subtitle={
          locked ? undefined : (
            <Text footnote className={problem ? "text-danger" : "text-muted"}>
              {done ? t("Ready") : subtitle}
            </Text>
          )
        }
        trailing={busy === id ? <Spinner /> : undefined}
        onPress={press}
      />
    );
  });
}

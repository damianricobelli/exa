import React from "react";
import { useTranslation } from "react-i18next";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import { CircleAlert } from "../../generated/icons/CircleAlert";
import { Hourglass } from "../../generated/icons/Hourglass";
import { Landmark } from "../../generated/icons/Landmark";
import Row from "../shared/Row";
import Text from "../shared/Text";

export default function Banner({
  step,
  title,
  description,
  onPress,
}: {
  description: string;
  onPress: () => void;
  step: "action" | "failed" | "pending" | "review" | "unavailable";
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <Row
      className="mx-0 bg-surface px-4 py-3"
      leading={
        step === "pending" ? (
          <Landmark size={20} />
        ) : step === "review" ? (
          <Hourglass size={20} className="text-warning" />
        ) : (
          <CircleAlert size={20} className="text-danger" />
        )
      }
      title={title}
      subtitle={
        <Text footnote className={step === "pending" || step === "review" ? "text-muted" : "text-danger"}>
          {step === "failed" ? t("It wasn't approved. Contact support to continue.") : description}
        </Text>
      }
      trailing={<ChevronRight size={18} className="text-subtle" />}
      onPress={onPress}
    />
  );
}

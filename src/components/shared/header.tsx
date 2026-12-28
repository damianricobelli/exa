import React, { use, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import IconButton from "./icon-button";
import Text from "./text";
import TopicSheet, { useTopics, type Topic } from "./topic-sheet";
import { ChevronLeft } from "../../generated/icons/chevron-left";
import { Info } from "../../generated/icons/info";
import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";
import PaneContext from "../context/pane-context";

export default function Header({
  className,
  onBack,
  title,
  topic,
  trailing,
}: {
  className?: string;
  onBack?: () => void;
  title: string;
  topic?: Topic;
  trailing?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const desktop = useDesktop();
  const section = use(PaneContext) === "section";
  if (desktop) {
    return (
      <View className={cn("mb-3 min-h-10 flex-row items-center gap-3 px-5", !section && "mb-5 min-h-12", className)}>
        {onBack && !section && (
          <IconButton className="-ml-2.5" icon={ChevronLeft} aria-label={t("Back")} onBack={onBack} />
        )}
        <Text
          title={!section}
          title3={section}
          emphasized
          role="heading"
          aria-level={section ? 2 : 1}
          className="flex-1"
          numberOfLines={1}
        >
          {title}
        </Text>
        {trailing ?? (topic && <TopicButton topic={topic} />)}
      </View>
    );
  }
  return (
    <View className={cn("flex-row items-center h-15 gap-2 px-4", className)}>
      {onBack && <IconButton icon={ChevronLeft} aria-label={t("Back")} onBack={onBack} />}
      <Text subHeadline emphasized role="heading" className="flex-1 text-center" numberOfLines={1}>
        {title}
      </Text>
      {trailing ?? (topic ? <TopicButton topic={topic} /> : <View className="size-11" />)}
    </View>
  );
}

function TopicButton({ topic }: { topic: Topic }) {
  const [open, setOpen] = useState(false);
  const { title } = useTopics()[topic];
  return (
    <>
      <IconButton
        icon={Info}
        aria-label={title}
        onPress={() => {
          setOpen(true);
        }}
      />
      <TopicSheet
        open={open}
        topic={topic}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

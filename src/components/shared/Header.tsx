import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import IconButton from "./IconButton";
import Text from "./Text";
import TopicSheet, { useTopics, type Topic } from "./TopicSheet";
import { ChevronLeft } from "../../generated/icons/ChevronLeft";
import { Info } from "../../generated/icons/Info";
import cn from "../../utils/cn";

export default function Header({
  className,
  onBack,
  title,
  topic,
  trailing,
}: {
  className?: string;
  onBack: () => void;
  title: string;
  topic?: Topic;
  trailing?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className={cn("flex-row items-center h-15 gap-2 px-4", className)}>
      <IconButton icon={ChevronLeft} aria-label={t("Back")} onBack={onBack} />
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

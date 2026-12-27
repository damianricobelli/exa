import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { FadeInUp } from "react-native-reanimated";

import { Minus } from "../../generated/icons/Minus";
import { Plus } from "../../generated/icons/Plus";
import AnimatedView from "../shared/AnimatedView";
import Text from "../shared/Text";

export default function Question({
  question,
  answer,
  children,
}: {
  answer: string;
  children?: React.ReactNode;
  question: string;
}) {
  const [open, setOpen] = useState(false);
  function toggle() {
    setOpen(!open);
  }
  return (
    <View className="gap-4">
      <Pressable role="button" aria-expanded={open} onPress={toggle}>
        <View className="flex-row items-center gap-4">
          <Text subHeadline className="flex-1">
            {question}
          </Text>
          {open ? <Minus size={20} className="text-link" /> : <Plus size={20} className="text-link" />}
        </View>
      </Pressable>
      {open && (
        <AnimatedView entering={FadeInUp.duration(180)} className="gap-3">
          <Pressable tabIndex={-1} onPress={toggle}>
            <Text footnote className="text-muted">
              {answer}
            </Text>
          </Pressable>
          {children}
        </AnimatedView>
      )}
    </View>
  );
}

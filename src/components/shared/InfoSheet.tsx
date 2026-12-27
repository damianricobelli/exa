import React from "react";
import { View } from "react-native";

import ModalSheet, { Inset, ScrollView } from "./ModalSheet";
import SafeView from "./SafeView";
import Text from "./Text";

export default function InfoSheet({
  children,
  onClose,
  open,
  title,
}: {
  children: React.ReactNode;
  onClose: () => void;
  open: boolean;
  title: string;
}) {
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 px-4 pt-4 gap-4">
              <Text headline emphasized>
                {title}
              </Text>
              {children}
            </View>
          </View>
          <Inset />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

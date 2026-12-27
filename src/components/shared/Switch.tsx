import React from "react";
import { View } from "react-native";

import { Switch as HeroSwitch } from "heroui-native/switch";

export default function Switch({ checked }: { checked: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden>
      <HeroSwitch isSelected={checked}>
        <HeroSwitch.Thumb />
      </HeroSwitch>
    </View>
  );
}

import React from "react";
import { View } from "react-native";

import { Switch as HeroSwitch } from "heroui-native/switch";

import cn from "../../utils/cn";

export default function Switch({ checked }: { checked: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden>
      <HeroSwitch isSelected={checked} className={cn("h-8 w-13", !checked && "bg-track")}>
        <HeroSwitch.Thumb className="size-6.5" />
      </HeroSwitch>
    </View>
  );
}

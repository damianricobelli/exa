import React from "react";
import { View } from "react-native";

import { Switch as HeroSwitch } from "heroui-native/switch";
import { useCSSVariable } from "uniwind";

export default function Switch({ checked }: { checked: boolean }) {
  const [track, accent] = useCSSVariable(["--color-track", "--color-accent"]) as [string, string];
  return (
    <View pointerEvents="none" aria-hidden>
      <HeroSwitch isSelected={checked} className="h-8 w-13" animation={{ backgroundColor: { value: [track, accent] } }}>
        <HeroSwitch.Thumb className="size-6.5" />
      </HeroSwitch>
    </View>
  );
}

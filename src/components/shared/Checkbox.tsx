import React from "react";
import { View } from "react-native";

import { Checkbox as HeroCheckbox } from "heroui-native/checkbox";

export default function Checkbox({ checked, danger = false }: { checked: boolean; danger?: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden>
      <HeroCheckbox isSelected={checked} isInvalid={danger} />
    </View>
  );
}

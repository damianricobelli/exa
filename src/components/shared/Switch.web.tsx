import React from "react";

import { Switch as HeroSwitch } from "@heroui/react/switch";

export default function Switch({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none" inert>
      <HeroSwitch isSelected={checked}>
        <HeroSwitch.Control>
          <HeroSwitch.Thumb />
        </HeroSwitch.Control>
      </HeroSwitch>
    </span>
  );
}

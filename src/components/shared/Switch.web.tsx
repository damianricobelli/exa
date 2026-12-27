import React from "react";

import { Switch as HeroSwitch } from "@heroui/react/switch";

export default function Switch({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none" inert>
      <HeroSwitch
        isSelected={checked}
        className="[--switch-control-bg-hover:var(--track)] [--switch-control-bg:var(--track)]"
      >
        <HeroSwitch.Control className="h-8 w-13 rounded-full">
          <HeroSwitch.Thumb className="ms-0.75 size-6.5 rounded-full bg-white [--switch-thumb-offset:1.25rem]" />
        </HeroSwitch.Control>
      </HeroSwitch>
    </span>
  );
}

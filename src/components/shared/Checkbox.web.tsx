import React from "react";

import { Checkbox as HeroCheckbox } from "@heroui/react/checkbox";

export default function Checkbox({ checked, danger = false }: { checked: boolean; danger?: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none" inert>
      <HeroCheckbox isSelected={checked} isInvalid={danger} aria-hidden>
        <HeroCheckbox.Control>
          <HeroCheckbox.Indicator />
        </HeroCheckbox.Control>
      </HeroCheckbox>
    </span>
  );
}

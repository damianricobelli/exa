import React from "react";

import { Slider as HeroSlider } from "heroui-native/slider";

export default function Slider({
  label,
  max,
  min = 0,
  onChange,
  step,
  value,
}: {
  label: string;
  max: number;
  min?: number;
  onChange: (value: number) => void;
  step: number;
  value: number;
}) {
  return (
    <HeroSlider
      aria-label={label}
      className="w-full"
      minValue={min}
      maxValue={max}
      step={step}
      value={value}
      onChange={(next) => onChange(Array.isArray(next) ? (next[0] ?? min) : next)}
    >
      <HeroSlider.Track>
        <HeroSlider.Fill />
        <HeroSlider.Thumb />
      </HeroSlider.Track>
    </HeroSlider>
  );
}

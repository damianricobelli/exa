import React, { createElement, type ComponentType } from "react";
import { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect, Svg, type SvgProps } from "react-native-svg";

import { withUniwind } from "uniwind";

export type IconProperties = Omit<SvgProps, "height" | "width"> & { className?: string; size?: number };

const elements: Record<string, ComponentType<Record<string, unknown>>> = {
  circle: Circle,
  ellipse: Ellipse,
  line: Line,
  path: Path,
  polygon: Polygon,
  polyline: Polyline,
  rect: Rect,
};

const Frame = withUniwind(Svg, { color: { fromClassName: "className", styleProperty: "color" } });

export default function icon(nodes: [tag: string, attributes: Record<string, string>][]) {
  // eslint-disable-next-line @eslint-react/component-hook-factories -- called once per generated module
  return function Icon({ size = 24, strokeWidth = 2, className = "text-foreground", ...properties }: IconProperties) {
    return (
      <Frame
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        {...properties}
      >
        {nodes.map(([tag, attributes], index) =>
          createElement(elements[tag] ?? Path, { key: `${tag}${String(index)}`, ...attributes }),
        )}
      </Frame>
    );
  };
}

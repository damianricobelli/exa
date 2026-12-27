import React, { createElement, type SVGProps } from "react";

import cn from "../../utils/cn";

export type IconProperties = Omit<SVGProps<SVGSVGElement>, "height" | "width"> & { size?: number };

export default function icon(nodes: [tag: string, attributes: Record<string, string>][]) {
  // eslint-disable-next-line @eslint-react/component-hook-factories -- called once per generated module
  return function Icon({ size = 24, strokeWidth = 2, className, ...properties }: IconProperties) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className={cn("shrink-0 text-foreground", className)}
        {...properties}
      >
        {nodes.map(([tag, attributes], index) => createElement(tag, { key: `${tag}${String(index)}`, ...attributes }))}
      </svg>
    );
  };
}

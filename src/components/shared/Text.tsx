import React from "react";
import { Platform, Text as NativeText, type TextProps } from "react-native";

import { useQuery } from "@tanstack/react-query";

import cn from "../../utils/cn";

const sizes = {
  largeTitle: "text-large-title tracking-tight",
  title: "text-title tracking-tight",
  title2: "text-title2 tracking-tight",
  title3: "text-title3",
  headline: "text-headline",
  body: "text-headline",
  callout: "text-callout",
  subHeadline: "text-subheadline",
  footnote: "text-footnote",
  caption: "text-caption",
  caption2: "text-caption2",
} as const;

export type TextProperties = Partial<Record<keyof typeof sizes, boolean>> &
  TextProps & {
    className?: string;
    emphasized?: boolean;
    ref?: React.Ref<React.ComponentRef<typeof NativeText>>;
    sensitive?: boolean;
  };

export default function Text({ sensitive, ...properties }: TextProperties) {
  return sensitive ? <SensitiveText {...properties} /> : <PlainText {...properties} />;
}

function SensitiveText({ children, ...properties }: Omit<TextProperties, "sensitive">) {
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  return <PlainText {...properties}>{hidden ? "***" : children}</PlainText>;
}

function PlainText({
  largeTitle,
  title,
  title2,
  title3,
  headline,
  body,
  callout,
  subHeadline,
  footnote,
  caption,
  caption2,
  emphasized,
  className,
  style,
  ...properties
}: Omit<TextProperties, "sensitive">) {
  const variants = {
    largeTitle,
    title,
    title2,
    title3,
    headline,
    body,
    callout,
    subHeadline,
    footnote,
    caption,
    caption2,
  };
  return (
    <NativeText
      className={cn(
        "text-foreground",
        emphasized ? "font-semibold" : "font-normal",
        (Object.keys(sizes) as (keyof typeof sizes)[]).filter((key) => variants[key]).map((key) => sizes[key]),
        className,
      )}
      style={[variant, style]}
      {...properties}
    />
  );
}

const variant: TextProps["style"] = [
  { fontVariant: ["stylistic-one", "stylistic-two", "stylistic-three"] },
  Platform.OS === "android" && { includeFontPadding: false },
];

export const base =
  "h-auto min-h-14 gap-2 rounded-2xl px-5 web:desktop:min-h-11.5 web:desktop:rounded-[14px] web:desktop:px-4.5";

export const label = "text-subheadline font-semibold web:desktop:text-[1rem]";

export const fills: Partial<Record<Variant, string>> = {
  secondary: "bg-surface active:bg-surface-secondary",
  ink: "bg-foreground active:bg-foreground",
};

export const labels = {
  primary: "text-accent-foreground",
  secondary: "text-foreground",
  ink: "text-background",
  ghost: "text-link",
  danger: "text-danger-foreground",
  "danger-soft": "text-danger-soft-foreground",
} as const;

export type Variant = keyof typeof labels;

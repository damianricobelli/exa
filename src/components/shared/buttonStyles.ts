export const base = "h-auto min-h-14 gap-2 rounded-2xl px-4";

export const labels = {
  primary: "text-accent-foreground",
  secondary: "text-accent-soft-foreground",
  outline: "text-foreground",
  ghost: "text-link",
  danger: "text-danger-foreground",
  "danger-soft": "text-danger-soft-foreground",
} as const;

export type Variant = keyof typeof labels;

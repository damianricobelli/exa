import React from "react";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import cn from "../../utils/cn";

import type NativeSpinner from "./spinner";

export default function Spinner({ className = "text-link", size = "sm" }: ComponentProps<typeof NativeSpinner>) {
  const { t } = useTranslation();
  return (
    <span
      role="progressbar"
      aria-label={t("Loading")}
      className={cn("pointer-events-none relative block shrink-0", sizes[size], className)}
    >
      <span className="absolute inset-0 rounded-full border-2 border-current opacity-25" />
      <span className="absolute inset-0 animate-[spin_700ms_linear_infinite] rounded-full border-2 border-transparent border-t-current motion-reduce:animate-none" />
    </span>
  );
}

const sizes = { lg: "size-7.5", md: "size-5", sm: "size-4" };

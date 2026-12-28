import React, { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import cn from "../../utils/cn";
import groupDigits from "../../utils/group-digits";
import separatorOf from "../../utils/separator-of";
import Skeleton from "../shared/skeleton";

export default function MoneyField({
  focused = false,
  compact = false,
  danger = false,
  decimals,
  disabled = false,
  label,
  loading = false,
  onChange,
  prefix,
  readOnly = false,
  suffix,
  trailing,
  value,
}: {
  compact?: boolean;
  danger?: boolean;
  decimals: number;
  disabled?: boolean;
  focused?: boolean;
  label: string;
  loading?: boolean;
  onChange?: (value: string) => void;
  prefix?: string;
  readOnly?: boolean;
  suffix?: string;
  trailing?: React.ReactNode;
  value: string;
}) {
  const {
    i18n: { language },
  } = useTranslation();
  const decimal = separatorOf(language);
  const inputRef = useRef<HTMLInputElement>(null);
  const tailRef = useRef<number>(undefined);
  const text = group(value, language, decimal);
  useLayoutEffect(() => {
    if (!focused) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [focused]);
  useLayoutEffect(() => {
    if (tailRef.current === undefined) return;
    let left = tailRef.current;
    let position = text.length;
    while (left > 0 && position > 0) {
      position--;
      if (significant(text.charAt(position), decimal)) left--;
    }
    tailRef.current = undefined;
    inputRef.current?.setSelectionRange(position, position);
  });
  return (
    <label
      className={cn(
        "flex cursor-text items-center gap-3 rounded-[18px] bg-surface pr-4.5 ring-inset transition-shadow ",
        !readOnly && "focus-within:ring-2",
        danger ? "focus-within:ring-danger" : "focus-within:ring-focus",
      )}
    >
      <span className="grid min-w-0 flex-1 gap-0.5 pt-4 pb-3.5 pl-5">
        <span className="text-footnote text-muted">{label}</span>
        <span
          className={cn(
            "relative flex items-baseline gap-[0.18em] font-semibold tracking-[-0.02em] whitespace-nowrap tabular-nums",
            compact || text.length > 12 ? "text-[1.625rem] leading-[1.57]" : "text-[2.125rem] leading-[1.2]",
            danger ? "text-danger" : "text-foreground",
          )}
        >
          {loading && (
            <span className="absolute mt-1">
              <Skeleton width={120} height={28} />
            </span>
          )}
          {!!prefix && <span>{prefix.trim()}</span>}
          <input
            ref={inputRef}
            aria-invalid={danger}
            autoComplete="off"
            disabled={disabled}
            readOnly={readOnly}
            inputMode="decimal"
            placeholder={loading ? "" : "0"}
            className="w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-subtle"
            value={loading ? "" : text}
            onChange={({ currentTarget: { selectionStart, value: typed } }) => {
              const caret = selectionStart ?? typed.length;
              const next = read(typed, text, caret, decimal);
              const [, fraction = ""] = next?.split(".") ?? [];
              if (next === undefined || fraction.length > decimals) {
                tailRef.current = count(typed.slice(caret), decimal);
                onChange?.(value);
                return;
              }
              tailRef.current = count(typed.slice(caret), decimal);
              onChange?.(next);
            }}
          />
          {!!suffix && <span className="text-[1.125rem] font-normal tracking-normal text-muted">{suffix}</span>}
        </span>
      </span>
      {trailing}
    </label>
  );
}

function significant(character: string, decimal: string) {
  return character === decimal || /\d/.test(character);
}

function count(text: string, decimal: string) {
  return text.replaceAll(decimal === "." ? /[^\d.]/g : /[^\d,]/g, "").length;
}

function group(value: string, language: string, decimal: string) {
  if (!value) return "";
  const [integer = "", fraction] = value.split(".");
  return `${groupDigits(integer, language)}${fraction === undefined ? "" : `${decimal}${fraction}`}`;
}

function read(typed: string, previous: string, caret: number, decimal: string) {
  if (/[^\d.,\s]/.test(typed)) return;
  const pasted = typed.length > previous.length + 1;
  const inserted = typed.length === previous.length + 1 && /[.,]/.test(typed.charAt(caret - 1));
  if (inserted && previous.includes(decimal)) return;
  const last = Math.max(typed.lastIndexOf("."), typed.lastIndexOf(","));
  const point = inserted
    ? caret - 1
    : pasted && last !== -1 && typed.charAt(last) !== decimal && typed.length - last !== 4
      ? last
      : typed.lastIndexOf(decimal);
  const integer = (point === -1 ? typed : typed.slice(0, point)).replaceAll(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (point === -1) return integer;
  return `${integer || "0"}.${typed.slice(point + 1).replaceAll(/\D/g, "")}`;
}

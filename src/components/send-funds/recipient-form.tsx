import React, { useRef, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";
import { check, length, maxLength, minLength, pipe, regex, safeParse, string } from "valibot";

import { ChevronDown } from "../../generated/icons/chevron-down";
import runtimeKey from "../../i18n/runtime-key";
import countryName, { countryOptions } from "../../utils/countries";
import queryClient from "../../utils/query-client";
import subdivisions, { subdivisionsOptions } from "../../utils/subdivisions";
import Input from "../shared/input";
import NumberInput from "../shared/number-input";
import Segments from "../shared/segments";
import Text from "../shared/text";

import type { ParseKeys } from "i18next";
import type { GenericSchema } from "valibot";

export type FieldConfig = Pick<ComponentProps<typeof Input>, "autoCapitalize" | "inputMode"> & {
  kind: "country" | "select" | "subdivision" | "text";
  label: ParseKeys;
  multiline?: boolean;
  optional?: boolean;
  options?: { label: ParseKeys; value: string }[];
  path: string;
  transient?: boolean;
  validate?: GenericSchema<string>;
  variant?: boolean;
};

export const text = pipe(string(), minLength(1, "Required"));
export const name256 = pipe(string(), minLength(1, "Required"), maxLength(256, "Too long"));
export const isoCountry = pipe(string(), length(3, "Invalid country code"));
export const stateCode = pipe(string(), minLength(1, "Required"), maxLength(3, "Use a 1-3 letter state code"));
export const street = pipe(
  string(),
  minLength(4, "Must be at least 4 characters"),
  maxLength(35, "Must be 35 characters or less"),
);
export const line2 = pipe(string(), maxLength(35, "Must be 35 characters or less"));
export const routing = pipe(string(), regex(/^\d{9}$/, "Must be 9 numbers"));
export const iban = pipe(
  string(),
  check((value) => {
    const compact = value.replaceAll(/\s/g, "").toUpperCase();
    if (!/^[A-Z]{2}\d{2}[\dA-Z]{11,30}$/.test(compact)) return false;
    const digits = `${compact.slice(4)}${compact.slice(0, 4)}`.replaceAll(
      /[A-Z]/g,
      (letter) => String(letter.codePointAt(0)! - 55), // eslint-disable-line @typescript-eslint/no-non-null-assertion -- one letter
    );
    return BigInt(digits) % 97n === 1n;
  }, "Check the IBAN"),
);
export const clabe = pipe(string(), regex(/^\d{18}$/, "Must be 18 numbers"));
export const ukAccount = pipe(string(), regex(/^\d{8}$/, "Must be 8 numbers"));
export const sortCode = pipe(string(), regex(/^\d{6}$/, "Must be 6 numbers"));
export const achReference = pipe(
  string(),
  maxLength(10, "Must be 10 characters or less"),
  regex(/^[\dA-Z ]+$/i, "Letters, numbers and spaces only"),
);
export const wireReference = pipe(
  string(),
  minLength(1, "Required"),
  check(
    (value) => value.split("\n").every((line, index) => index < 4 && line.length <= 35),
    "Up to 4 lines of 35 characters",
  ),
);
export const eurReference = pipe(
  string(),
  minLength(6, "Must be 6 to 140 characters"),
  maxLength(140, "Must be 6 to 140 characters"),
  regex(/^[\dA-Z &./-]+$/i, "Letters, numbers, spaces and & - . / only"),
);
export const gbpReference = pipe(string(), maxLength(18, "Must be 18 characters or less"));
export const mxnReference = pipe(
  string(),
  maxLength(40, "Must be 40 characters or less"),
  regex(/^[\dA-Z ]+$/i, "Letters, numbers and spaces only"),
);
export const brlReference = pipe(string(), maxLength(100, "Must be 100 characters or less"));

export function addressFields({
  optionalGroup = false,
  requireStatePostal = false,
}: { optionalGroup?: boolean; requireStatePostal?: boolean } = {}): FieldConfig[] {
  return [
    {
      path: "address_streetLine1",
      label: "Address",
      kind: "text",
      optional: optionalGroup,
      validate: street,
    },
    {
      path: "address_streetLine2",
      label: "Address line 2",
      kind: "text",
      optional: true,
      validate: line2,
    },
    {
      path: "address_city",
      label: "City",
      kind: "text",
      optional: optionalGroup,
      validate: text,
    },
    {
      path: "address_country",
      label: "Country",
      kind: "country",
      optional: optionalGroup,
      validate: isoCountry,
    },
    {
      path: "address_state",
      label: "State",
      kind: "subdivision",
      autoCapitalize: "characters",
      optional: optionalGroup || !requireStatePostal,
      validate: stateCode,
    },
    {
      path: "address_postalCode",
      label: "Postal code",
      kind: "text",
      autoCapitalize: "characters",
      optional: optionalGroup || !requireStatePostal,
      validate: text,
    },
  ];
}

export function validator(field: FieldConfig) {
  return ({ value }: { value: string }) => {
    if (!field.validate) return;
    const trimmed = value.trim();
    if (field.optional && trimmed === "") return;
    const result = safeParse(field.validate, trimmed);
    return result.success ? undefined : result.issues[0].message;
  };
}

export function nest(flat: Record<string, string>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, rawValue] of Object.entries(flat)) {
    const value = rawValue.trim();
    if (value === "") continue;
    const separator = key.indexOf("_");
    if (separator === -1) {
      result[key] = value;
      continue;
    }
    const parent = key.slice(0, separator);
    const child = key.slice(separator + 1);
    if (typeof result[parent] !== "object" || result[parent] === null) result[parent] = {};
    (result[parent] as Record<string, string>)[child] = value;
  }
  return result;
}

function labelFor(field: FieldConfig, value: string, language: string): string {
  if (field.kind === "country") return countryName(value, language) ?? value;
  return field.options?.find((o) => o.value === value)?.label ?? value;
}

export function optionsFor(field: FieldConfig, country: string, language: string): { label: string; value: string }[] {
  if (field.kind === "country") return countryOptions(language);
  if (field.kind === "subdivision")
    return subdivisions(queryClient.getQueryData(subdivisionsOptions.queryKey), country);
  return field.options ?? [];
}

export function Field({
  label,
  optional,
  error,
  children,
}: {
  children: React.ReactNode;
  error?: string;
  label: string;
  optional?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <Text subHeadline>
        {label}
        {optional && <Text subHeadline className="text-subtle">{` (${t("optional")})`}</Text>}
      </Text>
      {children}
      {error && (
        <Text footnote role="alert" className="text-danger">
          {t(runtimeKey(error))}
        </Text>
      )}
    </View>
  );
}

function SelectField({
  label,
  displayValue,
  onPress,
  disabled,
}: {
  disabled?: boolean;
  displayValue?: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      aria-label={displayValue ? `${label}, ${displayValue}` : label}
      disabled={disabled}
      className="h-14 flex-row items-center gap-3 rounded-2xl bg-surface px-4 active:bg-surface-secondary disabled:opacity-50"
      onPress={onPress}
    >
      <Text subHeadline className="flex-1" numberOfLines={1}>
        {displayValue}
      </Text>
      <ChevronDown size={20} className="text-subtle" />
    </Pressable>
  );
}

export function useFieldFocus(fields: FieldConfig[]) {
  const inputsRef = useRef(new Map<string, null | { focus: () => void }>());
  return (path: string) => {
    const next = fields[fields.findIndex((field) => field.path === path) + 1];
    return {
      ref: (input: null | { focus: () => void }) => {
        inputsRef.current.set(path, input);
      },
      onNext:
        Platform.OS !== "web" && next?.kind === "text" && !next.options
          ? () => inputsRef.current.get(next.path)?.focus()
          : undefined,
    };
  };
}

export function FieldInput({
  ref,
  field,
  value,
  country,
  onBlur,
  onChange,
  onNext,
  onOpen,
}: {
  country: string;
  field: FieldConfig;
  onBlur?: () => void;
  onChange: (text: string) => void;
  onNext?: () => void;
  onOpen: () => void;
  ref?: (input: null | { focus: () => void }) => void;
  value: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: states, isError } = useQuery(subdivisionsOptions);
  const label = t(field.label);
  if (field.options && field.options.length < 3) {
    return (
      <Segments
        value={value}
        items={field.options.map((option) => ({ key: option.value, label: t(option.label) }))}
        onChange={onChange}
      />
    );
  }
  const regions = field.kind === "subdivision" && country ? subdivisions(states, country) : [];
  if (
    field.kind === "text" ||
    (field.kind === "subdivision" && country && (states || isError) && regions.length === 0)
  ) {
    const Entry = field.inputMode === "numeric" ? NumberInput : Input;
    return (
      <Entry
        ref={ref}
        aria-label={label}
        autoCapitalize={field.autoCapitalize ?? "words"}
        className={field.multiline ? "h-auto min-h-24 py-4" : undefined}
        multiline={field.multiline}
        enterKeyHint={onNext && !field.multiline ? "next" : undefined}
        inputAccessoryViewButtonLabel={t("Next")}
        submitBehavior={onNext && !field.multiline ? "submit" : undefined}
        onSubmitEditing={field.multiline ? undefined : onNext}
        value={value}
        onBlur={onBlur}
        onChangeText={onChange}
      />
    );
  }
  return (
    <SelectField
      label={label}
      disabled={field.kind === "subdivision" && regions.length === 0}
      displayValue={
        field.kind === "subdivision"
          ? country
            ? regions.find((option) => option.value === value)?.label
            : t("Select a country first")
          : value
            ? t(runtimeKey(labelFor(field, value, language)))
            : undefined
      }
      onPress={onOpen}
    />
  );
}

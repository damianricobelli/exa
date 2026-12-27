import type { ComponentProps, ComponentPropsWithoutRef, ComponentType } from "react";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { getStringAsync } from "expo-clipboard";

import { useQuery } from "@tanstack/react-query";
import { check, length, maxLength, minLength, pipe, regex, safeParse, string } from "valibot";

import { ChevronDown } from "../../generated/icons/ChevronDown";
import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import runtimeKey from "../../i18n/runtimeKey";
import cn from "../../utils/cn";
import { countryCodes, countryLabels } from "../../utils/countries";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import subdivisions, { subdivisionsOptions } from "../../utils/subdivisions";
import NumberInput from "../shared/NumberInput";
import Text from "../shared/Text";
import TextInput from "../shared/TextInput";

import type { ArrowRight } from "../../generated/icons/ArrowRight";
import type { ParseKeys } from "i18next";
import type { GenericSchema } from "valibot";

export type FieldConfig = Pick<ComponentProps<typeof TextInput>, "autoCapitalize" | "inputMode"> & {
  info?: boolean;
  kind: "country" | "option" | "select" | "subdivision" | "text";
  label: ParseKeys;
  multiline?: boolean;
  optional?: boolean;
  options?: {
    fee?: string;
    icon?: ComponentType<ComponentPropsWithoutRef<typeof ArrowRight>>;
    label: ParseKeys;
    time?: ParseKeys;
    value: string;
  }[];
  path: string;
  placeholder: ParseKeys;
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

export const countryOptions = countryCodes.map((code) => ({ value: code, label: countryLabels[code] ?? code }));

export function addressFields({
  optionalGroup = false,
  requireStatePostal = false,
}: { optionalGroup?: boolean; requireStatePostal?: boolean } = {}): FieldConfig[] {
  return [
    {
      path: "address_streetLine1",
      label: "Address",
      placeholder: "Enter address",
      kind: "text",
      optional: optionalGroup,
      validate: street,
    },
    {
      path: "address_streetLine2",
      label: "Address line 2",
      placeholder: "Optional second line",
      kind: "text",
      optional: true,
      validate: line2,
    },
    {
      path: "address_city",
      label: "City",
      placeholder: "Enter city",
      kind: "text",
      optional: optionalGroup,
      validate: text,
    },
    {
      path: "address_country",
      label: "Country",
      placeholder: "Select country",
      kind: "country",
      optional: optionalGroup,
      validate: isoCountry,
    },
    {
      path: "address_state",
      label: "State",
      placeholder: "1-3 letter code",
      kind: "subdivision",
      autoCapitalize: "characters",
      optional: optionalGroup || !requireStatePostal,
      validate: stateCode,
    },
    {
      path: "address_postalCode",
      label: "Zip code",
      placeholder: "Enter zip code",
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

export function labelFor(field: FieldConfig, value: string): string {
  if (field.kind === "country") return countryLabels[value] ?? value;
  return field.options?.find((o) => o.value === value)?.label ?? value;
}

export function optionsFor(field: FieldConfig, country: string): { label: string; value: string }[] {
  if (field.kind === "country") return countryOptions;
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
    <View className="gap-1">
      <View className="flex-row gap-1 items-baseline">
        <Text footnote emphasized>
          {label}
        </Text>
        {optional && (
          <Text footnote className="text-subtle">
            ({t("optional")})
          </Text>
        )}
      </View>
      {children}
      {error && (
        <Text footnote className="text-danger">
          {t(runtimeKey(error))}
        </Text>
      )}
    </View>
  );
}

export function TextField({
  placeholder,
  value,
  multiline,
  onChangeText,
  autoCapitalize = "words",
  inputMode,
}: Pick<FieldConfig, "autoCapitalize" | "inputMode" | "multiline"> & {
  onChangeText: (text: string) => void;
  placeholder: string;
  value: string;
}) {
  const Entry = inputMode === "numeric" ? NumberInput : TextInput;
  return (
    <View className="flex-row bg-surface rounded-xl items-center overflow-hidden">
      <Entry
        autoCapitalize={autoCapitalize}
        className={cn("flex-1 bg-transparent", multiline && "h-auto min-h-24 py-4")}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        numberOfLines={multiline ? 4 : undefined}
      />
      <Pressable
        className="bg-accent-soft p-3 self-stretch justify-center items-center"
        onPress={() => {
          getStringAsync()
            .then((clip) => {
              if (clip) onChangeText(clip.trim());
            })
            .catch(reportError);
        }}
      >
        <ClipboardPaste size={24} className="text-link" />
      </Pressable>
    </View>
  );
}

export function SelectField({
  placeholder,
  value,
  displayValue,
  onPress,
  disabled,
}: {
  disabled?: boolean;
  displayValue?: string;
  onPress: () => void;
  placeholder: string;
  value: string;
}) {
  return (
    <Pressable
      className={cn(
        "flex-row bg-surface rounded-xl border border-border items-center overflow-hidden",
        disabled && "opacity-50",
      )}
      onPress={disabled ? undefined : onPress}
      role="button"
      aria-disabled={disabled}
    >
      <Text className={cn("flex-1 p-2", value ? "text-foreground" : "text-subtle")}>
        {(displayValue ?? value) || placeholder}
      </Text>
      <View className="bg-accent-soft p-3 self-stretch justify-center items-center">
        <ChevronDown size={24} className="text-link" />
      </View>
    </Pressable>
  );
}

export function OptionField({
  label,
  options,
  value,
  onChange,
}: {
  label: ParseKeys;
  onChange: (value: string) => void;
  options: NonNullable<FieldConfig["options"]>;
  value: string;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-4" role="radiogroup" aria-label={t(label)}>
      {options.map(({ value: option, label: name, icon: Icon, time, fee }) => {
        const selected = value === option;
        return (
          <Pressable
            key={option}
            className={cn(
              "flex-row gap-3 items-center p-5 bg-surface rounded-2xl border active:opacity-70",
              selected ? "border-accent" : "border-border",
            )}
            role="radio"
            aria-checked={selected}
            onPress={() => {
              onChange(option);
            }}
          >
            <View className="flex-1 gap-3">
              <View className="flex-row gap-2 items-center">
                {Icon && <Icon size={24} color="iconBrandDefault" />}
                <Text emphasized headline>
                  {t(name)}
                </Text>
              </View>
              <View className="flex-row gap-8">
                {time && (
                  <OptionDetail label={t("Estimated time")}>
                    <Text footnote className="text-muted">
                      {t(time)}
                    </Text>
                  </OptionDetail>
                )}
                {fee && (
                  <OptionDetail label={t("Fees")}>
                    <View className="flex-row gap-1 items-center">
                      <Text footnote className="line-through text-muted">
                        {fee}
                      </Text>
                      <Text footnote emphasized className="text-success">
                        {t("Free")}
                      </Text>
                    </View>
                  </OptionDetail>
                )}
              </View>
            </View>
            <View
              className={cn(
                "w-6 h-6 rounded-full border items-center justify-center",
                selected ? "border-accent" : "border-border",
              )}
            >
              {selected && <View className="w-3 h-3 rounded-full bg-accent" />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FieldInput({
  field,
  value,
  country,
  onChange,
  onOpen,
}: {
  country: string;
  field: FieldConfig;
  onChange: (text: string) => void;
  onOpen: () => void;
  value: string;
}) {
  const { t } = useTranslation();
  const { data: states, isError } = useQuery(subdivisionsOptions);
  if (field.kind === "option") {
    return <OptionField label={field.label} options={field.options ?? []} value={value} onChange={onChange} />;
  }
  if (field.kind === "text") {
    return (
      <TextField
        placeholder={t(field.placeholder)}
        value={value}
        multiline={field.multiline}
        autoCapitalize={field.autoCapitalize}
        inputMode={field.inputMode}
        onChangeText={onChange}
      />
    );
  }
  if (field.kind === "subdivision") {
    if (!country) return <SelectField placeholder={t("Select a country first")} value="" disabled onPress={onOpen} />;
    if (!states && !isError) {
      return <SelectField placeholder={t("Select state")} value={value} disabled onPress={onOpen} />;
    }
    const subs = subdivisions(states, country);
    if (subs.length === 0) {
      return (
        <TextField
          placeholder={t(field.placeholder)}
          value={value}
          autoCapitalize={field.autoCapitalize}
          onChangeText={onChange}
        />
      );
    }
    return (
      <SelectField
        placeholder={t("Select state")}
        value={value}
        displayValue={subs.find((option) => option.value === value)?.label}
        onPress={onOpen}
      />
    );
  }
  return (
    <SelectField
      placeholder={t(field.placeholder)}
      value={value}
      displayValue={value ? t(runtimeKey(labelFor(field, value))) : undefined}
      onPress={onOpen}
    />
  );
}

function OptionDetail({ label, children }: { children: React.ReactNode; label: string }) {
  return (
    <View className="gap-0.5">
      <Text caption2 className="text-subtle">
        {label}
      </Text>
      {children}
    </View>
  );
}

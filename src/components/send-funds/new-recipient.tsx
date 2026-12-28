import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { getPixKeyType, isCNPJ, isCPF, PixKeyType } from "@pix.js/qrcode";
import { useForm, useSelector } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { alpha2ToAlpha3 } from "i18n-iso-countries/index";

import {
  achReference,
  addressFields,
  brlReference,
  clabe,
  eurReference,
  Field,
  FieldInput,
  gbpReference,
  iban,
  mxnReference,
  name256,
  nest,
  optionsFor,
  routing,
  sortCode,
  text,
  ukAccount,
  useFieldFocus,
  validator,
  wireReference,
  type FieldConfig,
} from "./recipient-form";
import Scanner from "./scanner";
import { Eye } from "../../generated/icons/eye";
import { EyeOff } from "../../generated/icons/eye-off";
import { QrCode } from "../../generated/icons/qr-code";
import runtimeKey from "../../i18n/runtime-key";
import { bridgeRails, currencies, isValidCurrency } from "../../utils/currencies";
import { isPixKey, parseBRCode, pixAccount, taxDocument } from "../../utils/pix";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { APIError, createExternalAccount, type ErrorCode } from "../../utils/server";
import { toast } from "../../utils/toast";
import useBack from "../../utils/use-back";
import useContacts from "../../utils/use-contacts";
import useDraft from "../../utils/use-draft";
import useIsBusiness from "../../utils/use-is-business";
import Footer from "../shared/footer";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import SafeView from "../shared/safe-view";
import SelectSheet from "../shared/select-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { ParseKeys } from "i18next";

export default function NewRecipient() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { contact, currency, found, provider, scan } = useLocalSearchParams();
  const business = useIsBusiness();
  const { link } = useContacts();

  const [account] = useState(() =>
    found === "1" ? queryClient.getQueryData<string>(["offramp", "account"]) : undefined,
  );
  const scanning = scan === "1";
  const [openSelect, setOpenSelect] = useState<string | undefined>();
  const [invalid, setInvalid] = useState(false);
  const restored = useDraft(
    `send-funds/new-recipient/${String(currency)}`,
    (): { amount?: string; values: Record<string, string> } => ({
      amount,
      values: form.state.values,
    }),
  );
  const [amount, setAmount] = useState(restored?.amount);

  useEffect(() => {
    if (!invalid) return;
    const timer = setTimeout(() => setInvalid(false), 4000);
    return () => clearTimeout(timer);
  }, [invalid]);

  const currencyKey = typeof currency === "string" ? currency : "";
  const build = forms[currencyKey];

  const allFields = build ? supersetFields(build) : [];
  const variantField = allFields.find((field) => field.variant);
  const defaultValues: Record<string, string> = Object.fromEntries(allFields.map((f) => [f.path, ""]));
  for (const field of allFields) {
    if (field.kind === "select" && field.options?.[0]) {
      defaultValues[field.path] = field.options[0].value;
    }
  }

  if (business && "accountOwnerType" in defaultValues) defaultValues.accountOwnerType = "business";
  if ("address_country" in defaultValues) defaultValues.address_country = homes[currencyKey] ?? "";

  const createMutation = useMutation({
    mutationFn: createExternalAccount,
    onSuccess: (newAccount) => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      if (typeof contact === "string") link(contact, newAccount.id);
      const usable = newAccount.addressValid !== false;
      if (!usable) {
        toast.warning(t("Contact created, but its details need review before you can send."));
        router.dismissTo("/send-funds");
        return;
      }
      if (typeof contact === "string") {
        toast.success(t("Contact saved successfully"));
        router.dismissTo({ pathname: "/send-funds/contact", params: { id: contact } });
        return;
      }
      router.navigate({
        pathname: "/send-funds/send-amount",
        params: { currency, provider, contactId: newAccount.id, ...(amount && { amount }) },
      });
    },
    meta: {
      toast: (error) => {
        const codeMessage = error instanceof APIError && error.text ? errorMessages[error.text] : undefined;
        return [codeMessage ? t(codeMessage) : t("Couldn't create the account. Please try again.")];
      },
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text && errorMessages[error.text])) reportError(error);
    },
  });

  const form = useForm({
    defaultValues: {
      ...defaultValues,
      ...(account && { [currency === "MXN" ? "clabe" : "accountNumber"]: account }),
      ...restored?.values,
    },
    onSubmit: ({ value }) => {
      if (!build) return;
      const fields = build({
        ownerType: value.accountOwnerType,
        variant: variantField ? value[variantField.path] : undefined,
      });
      const activePaths = new Set(fields.filter((f) => !f.transient).map((f) => f.path));
      const stripped = Object.fromEntries(Object.entries(value).filter(([k, v]) => v !== "" && activePaths.has(k)));
      if (stripped.account_pixKey && parseBRCode(stripped.account_pixKey)) {
        stripped.account_brCode = stripped.account_pixKey;
        delete stripped.account_pixKey;
      } else if (stripped.account_pixKey && (isCPF(stripped.account_pixKey) || isCNPJ(stripped.account_pixKey))) {
        stripped.account_pixKey = stripped.account_pixKey.replaceAll(/\D/g, "");
      }
      if (stripped.account_documentNumber) {
        stripped.account_documentNumber = stripped.account_documentNumber.replaceAll(/\D/g, "");
      }
      if (!("accountOwnerName" in stripped)) {
        stripped.accountOwnerName = [stripped.businessName, stripped.firstName, stripped.lastName]
          .filter(Boolean)
          .join(" ");
      }
      if (currencyKey === "EUR" && stripped.accountNumber)
        stripped.accountNumber = stripped.accountNumber.replaceAll(/\s/g, "").toUpperCase();
      const country = currencyKey === "EUR" && alpha2ToAlpha3(stripped.accountNumber?.slice(0, 2) ?? "");
      const payload = { currency: currencyKey, ...(country && { country }), ...nest(stripped) };
      createMutation.mutate(payload as Parameters<typeof createExternalAccount>[0]);
    },
  });
  function clear(path: string) {
    form.resetField(path);
    form.setFieldValue(path, defaultValues[path] ?? "", { dontUpdateMeta: true, dontValidate: true }); // cspell:ignore dont
  }

  const currentOwnerType = useSelector(form.store, ({ values }) => values.accountOwnerType ?? "");
  const currentVariant = useSelector(form.store, ({ values }) =>
    variantField ? (values[variantField.path] ?? "") : "",
  );
  const currentCountry = useSelector(form.store, ({ values }) => values.address_country ?? "");

  const visibleFields = build ? build({ ownerType: currentOwnerType, variant: currentVariant }) : [];
  const focus = useFieldFocus(visibleFields);

  const canContinue = useSelector(form.store, ({ values, fieldMeta }) => {
    return visibleFields.every((field) => {
      const value = values[field.path];
      if (!field.optional && !value) return false;
      if (value && validator(field)({ value })) return false;
      const meta = fieldMeta[field.path];
      if (meta?.errors.some((error) => !!error)) return false;
      return true;
    });
  });

  if (typeof currency !== "string" || !isValidCurrency(currency) || !build) {
    return <Redirect href="/send-funds" />;
  }

  function fill(path: string, value?: string) {
    if (!value) return false;
    const field = allFields.find((f) => f.path === path);
    if (!field || validator(field)({ value })) return false;
    form.setFieldValue(path, value);
    return true;
  }

  function read(data: string) {
    const code = parseBRCode(data);
    if (!code) {
      setInvalid(true);
      return false;
    }
    if (!(code.type === "static" && fill("account_pixKey", code.key))) fill("account_pixKey", code.brCode);
    for (const [path, value] of Object.entries({
      accountOwnerName: code.ownerName,
      address_city: code.city,
      address_country: code.country,
      address_postalCode: code.postalCode,
      ...(code.type === "static" && { account_documentNumber: code.key, reference: code.txId }),
    })) {
      fill(path, value);
    }
    setAmount(code.type === "static" && code.value ? code.value.toFixed(2) : undefined);
    router.setParams({ scan: undefined });
    return true;
  }

  if (scanning) {
    return (
      <Scanner
        title={t("Scan QR code")}
        hint={t("Point at a PIX QR code.")}
        error={invalid ? t("This QR code isn't a PIX code. Try another one.") : undefined}
        onClose={() => {
          back(() => {
            router.setParams({ scan: undefined });
          });
        }}
        onPaste={read}
        onScan={read}
      />
    );
  }

  const openField = openSelect ? visibleFields.find((f) => f.path === openSelect) : undefined;

  return (
    <SafeView className="size-full bg-background" keyboard>
      <Header
        title={t("Account in {{country}}", { country: t(currencies[currency].country) })}
        onBack={() => {
          back(() => {
            router.replace("/send-funds");
          });
        }}
        trailing={
          currency === "BRL" ? (
            <IconButton
              icon={QrCode}
              aria-label={t("Scan QR code")}
              onPress={() => {
                router.setParams({ scan: "1" });
              }}
            />
          ) : undefined
        }
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-5 px-5 pt-6 pb-8"
        contentInset={{ bottom: 12 }}
        fadingEdgeLength={{ start: 0, end: 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {visibleFields.map((field) => (
          <form.Field key={field.path} name={field.path} validators={{ onChange: validator(field) }}>
            {({ state: { value, meta }, handleBlur, handleChange }) => {
              function change(next: string) {
                handleChange(next);
                if (next === value) return;
                if (field.variant || field.path === "account_pixKey") clear("reference");
                if (field.path === "account_pixKey") setAmount(undefined);
              }
              const code = field.path === "account_pixKey" ? parseBRCode(value) : undefined;
              const error = meta.isBlurred && value ? validator(field)({ value }) : undefined;
              return (
                <Field label={t(field.label)} optional={field.optional} error={error}>
                  {code ? (
                    <BRCodeField value={value} name={code.ownerName} />
                  ) : (
                    <FieldInput
                      {...focus(field.path)}
                      field={field}
                      value={value}
                      country={currentCountry}
                      onBlur={handleBlur}
                      onChange={change}
                      onOpen={() => {
                        setOpenSelect(field.path);
                      }}
                    />
                  )}
                  {field.path === "account_pixKey" && <AccountHint value={value} code={code} />}
                  {field.variant && (
                    <Text footnote className="text-muted">
                      {t("How your money is sent. ACH costs less, wire arrives sooner.")}
                    </Text>
                  )}
                </Field>
              );
            }}
          </form.Field>
        ))}
        <Text footnote className="text-muted">
          {t("Use the name exactly as the bank has it. If it doesn't match, the bank can reject the transfer.")}
        </Text>
      </ScrollView>
      <Footer fade>
        <Button
          disabled={!canContinue}
          loading={createMutation.isPending}
          onPress={() => {
            form.handleSubmit().catch(reportError);
          }}
        >
          <Button.Label>{t("Save account")}</Button.Label>
        </Button>
      </Footer>

      {openField &&
        (openField.kind === "country" || openField.kind === "select" || openField.kind === "subdivision") && (
          <SelectSheet
            open
            onClose={() => {
              setOpenSelect(undefined);
            }}
            title={openField.kind === "country" ? t("Select a country") : t(openField.label)}
            options={optionsFor(openField, currentCountry, language).map((o) => ({
              label: t(runtimeKey(o.label)),
              value: o.value,
            }))}
            value={form.getFieldValue(openField.path)}
            onChange={(newValue) => {
              form.setFieldValue(openField.path, newValue);
              if (openField.path === "address_country") clear("address_state");
            }}
            heightPercent={openField.kind === "select" ? undefined : 70}
          />
        )}
    </SafeView>
  );
}

const homes: Record<string, string> = { BRL: "BRA", GBP: "GBR", MXN: "MEX", USD: "USA" };

const pixKeyLabels: Record<PixKeyType, ParseKeys> = {
  [PixKeyType.Cpf]: runtimeKey("CPF"),
  [PixKeyType.Cnpj]: runtimeKey("CNPJ"),
  [PixKeyType.Email]: "Email",
  [PixKeyType.Phone]: "Phone number",
  [PixKeyType.Evp]: "Random key",
};

const errorMessages: Partial<Record<ErrorCode, ParseKeys>> = {
  "not approved": "Your identity isn't approved for this currency yet",
  "not started": "You still need to finish opening your account in this currency",
  "no credential": "Session expired, please log in again",
  "external account already exists": "This bank account is already on your list",
  "transfer not found": "This contact needs to be recreated before you can send",
  "invalid bank name": "Bank name not accepted, try a different one",
  "postal code required": "Postal code is required for this country",
};

const ownerName: FieldConfig = {
  path: "accountOwnerName",
  label: "Account holder",
  kind: "text",
  validate: name256,
};
const bankName: FieldConfig = {
  path: "bankName",
  label: "Bank",
  kind: "text",
  validate: name256,
};
const ownerTypeSelect: FieldConfig = {
  path: "accountOwnerType",
  label: "The account belongs to",
  kind: "select",
  options: [
    { value: "individual", label: "A person" },
    { value: "business", label: "A business" },
  ],
};
const businessName: FieldConfig = {
  path: "businessName",
  label: "Business name",
  kind: "text",
  validate: text,
};
const firstName: FieldConfig = {
  path: "firstName",
  label: "First name",
  kind: "text",
  validate: text,
};
const lastName: FieldConfig = {
  path: "lastName",
  label: "Last name",
  kind: "text",
  validate: text,
};

function nameFields(ownerType?: string): FieldConfig[] {
  return ownerType === "business" ? [businessName] : [firstName, lastName];
}

function AccountHint({ value, code }: { code: ReturnType<typeof parseBRCode>; value: string }) {
  const { t } = useTranslation();
  const trimmed = value.trim();
  if (!code) {
    if (!isPixKey(trimmed)) return null;
    return (
      <Text footnote className="text-subtle">
        {t("PIX key: {{type}}", { type: t(pixKeyLabels[getPixKeyType(trimmed)]) })}
      </Text>
    );
  }
  if (code.type !== "dynamic" || !code.oneTime) return null;
  return (
    <View className="gap-0.5">
      <Text footnote className="text-warning">
        {t("One-time charge")}
      </Text>
      <Text caption className="text-subtle">
        {t("The saved contact may stop working once it's paid.")}
      </Text>
    </View>
  );
}

function BRCodeField({ value, name }: { name?: string; value: string }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  return (
    <View className="min-h-14 flex-row items-center overflow-hidden rounded-2xl bg-surface pl-4">
      {revealed ? (
        <Text className="flex-1 py-3 text-muted select-text" caption>
          {value}
        </Text>
      ) : (
        <Text subHeadline className="flex-1" numberOfLines={1}>
          {name ? t("PIX code from {{name}}", { name }) : t("PIX code")}
        </Text>
      )}
      <Pressable
        className="size-14 items-center justify-center active:opacity-70"
        role="button"
        aria-label={t(revealed ? "Hide BR Code" : "Show BR Code")}
        onPress={() => {
          setRevealed(!revealed);
        }}
      >
        {revealed ? <EyeOff size={20} /> : <Eye size={20} />}
      </Pressable>
    </View>
  );
}

function referenceField(validate: FieldConfig["validate"]): FieldConfig {
  return {
    path: "reference",
    label: "Reference",
    kind: "text",
    autoCapitalize: "sentences",
    optional: true,
    validate,
  };
}

const forms: Record<string, (d: { ownerType?: string; variant?: string }) => FieldConfig[]> = {
  USD: ({ variant }) => [
    ownerName,
    {
      path: "routingNumber",
      label: "Routing number",
      kind: "text",
      inputMode: "numeric",
      validate: routing,
    },
    {
      path: "accountNumber",
      label: "Account number",
      kind: "text",
      inputMode: "numeric",
      validate: text,
    },
    {
      path: "checkingOrSavings",
      label: "Account type",
      kind: "select",
      options: [
        { value: "checking", label: "Checking" },
        { value: "savings", label: "Savings" },
      ],
    },
    bankName,
    ...addressFields({ requireStatePostal: true }),
    {
      path: "rail",
      label: "Transfer type",
      kind: "select",
      variant: true,
      options: [
        { value: "ach", label: runtimeKey(bridgeRails.ach.label) },
        { value: "wire", label: runtimeKey(bridgeRails.wire.label) },
      ],
    },
    variant === "wire"
      ? { ...referenceField(wireReference), multiline: true, optional: false }
      : referenceField(achReference),
  ],
  MXN: () => [
    ownerName,
    {
      path: "clabe",
      label: "CLABE",
      kind: "text",
      inputMode: "numeric",
      validate: clabe,
    },
    bankName,
    ...addressFields(),
    referenceField(mxnReference),
  ],
  EUR: ({ ownerType }) => [
    ownerTypeSelect,
    ...nameFields(ownerType),
    {
      path: "accountNumber",
      label: "IBAN",
      kind: "text",
      autoCapitalize: "characters",
      validate: iban,
    },
    {
      path: "bic",
      label: "BIC",
      kind: "text",
      autoCapitalize: "characters",
      optional: true,
      validate: text,
    },
    bankName,
    ...addressFields(),
    referenceField(eurReference),
  ],
  GBP: ({ ownerType }) => [
    ownerTypeSelect,
    ...nameFields(ownerType),
    {
      path: "accountNumber",
      label: "Account number",
      kind: "text",
      inputMode: "numeric",
      validate: ukAccount,
    },
    {
      path: "sortCode",
      label: "Sort code",
      kind: "text",
      inputMode: "numeric",
      validate: sortCode,
    },
    bankName,
    ...addressFields(),
    referenceField(gbpReference),
  ],
  BRL: () => [
    ownerName,
    {
      path: "account_pixKey",
      label: "PIX key or BR Code",
      kind: "text",
      autoCapitalize: "none",
      validate: pixAccount,
    },
    {
      path: "account_documentNumber",
      label: "Document number",
      kind: "text",
      autoCapitalize: "characters",
      optional: true,
      validate: taxDocument,
    },
    bankName,
    ...addressFields(),
    referenceField(brlReference),
  ],
};

function supersetFields(build: (d: { ownerType?: string; variant?: string }) => FieldConfig[]): FieldConfig[] {
  const base = build({});
  const ownerTypes = base.find((f) => f.path === "accountOwnerType")?.options?.map((o) => o.value) ?? [""];
  const variants = base.find((f) => f.variant)?.options?.map((o) => o.value) ?? [""];
  const all = new Map<string, FieldConfig>();
  for (const ownerType of ownerTypes) {
    for (const variant of variants) {
      for (const field of build({ ownerType, variant })) if (!all.has(field.path)) all.set(field.path, field);
    }
  }
  return [...all.values()];
}

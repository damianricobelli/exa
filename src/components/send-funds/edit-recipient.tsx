import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useForm, useSelector } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";

import {
  addressFields,
  Field,
  FieldInput,
  nest,
  optionsFor,
  routing,
  useFieldFocus,
  validator,
  type FieldConfig,
} from "./recipient-form";
import runtimeKey from "../../i18n/runtime-key";
import { isValidCurrency } from "../../utils/currencies";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { APIError, updateExternalAccount, type ErrorCode } from "../../utils/server";
import { toast } from "../../utils/toast";
import useBack from "../../utils/use-back";
import useDraft from "../../utils/use-draft";
import Footer from "../shared/footer";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import SelectSheet from "../shared/select-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { ParseKeys } from "i18next";

export default function EditRecipient() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { id, currency } = useLocalSearchParams();

  const [openSelect, setOpenSelect] = useState<string | undefined>();

  const currencyKey = typeof currency === "string" ? currency : "";
  const isUSD = currencyKey === "USD";

  const accountFields: FieldConfig[] = isUSD
    ? [
        {
          path: "account_routingNumber",
          label: "Routing number",
          kind: "text",
          inputMode: "numeric",
          optional: true,
          validate: routing,
        },
        {
          path: "account_checkingOrSavings",
          label: "Account type",
          kind: "select",
          optional: true,
          options: [
            { value: "checking", label: "Checking" },
            { value: "savings", label: "Savings" },
          ],
        },
      ]
    : [];
  const address = addressFields(isUSD ? { optionalGroup: true } : {});
  const fields = [...accountFields, ...address];
  const focus = useFieldFocus(fields);
  const sections: { fields: FieldConfig[]; subtitle?: ParseKeys; title?: ParseKeys }[] = isUSD
    ? [
        { title: "Account details", fields: accountFields },
        { title: "Address", subtitle: "Leave blank to keep it, or enter the complete new address.", fields: address },
      ]
    : [{ fields: address }];
  const defaultValues: Record<string, string> = Object.fromEntries(fields.map((f) => [f.path, ""]));

  const updateMutation = useMutation({
    mutationFn: (input: Parameters<typeof updateExternalAccount>[1]) =>
      updateExternalAccount(typeof id === "string" ? id : "", input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      toast.success(t("Contact updated"));
      back(() => {
        router.replace("/send-funds");
      });
    },
    meta: {
      toast: (error) => {
        const codeMessage = error instanceof APIError && error.text ? errorMessages[error.text] : undefined;
        return [codeMessage ? t(codeMessage) : t("Couldn't update the contact. Please try again.")];
      },
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text && errorMessages[error.text])) reportError(error);
    },
  });

  const restored = useDraft(`send-funds/edit-recipient/${String(id)}`, (): Record<string, string> => form.state.values);
  const form = useForm({
    defaultValues: { ...defaultValues, ...restored },
    onSubmit: ({ value }) => {
      if (typeof currency !== "string") return;
      const stripped = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== ""));
      const payload = { currency, ...nest(stripped) };
      updateMutation.mutate(payload as Parameters<typeof updateExternalAccount>[1]);
    },
  });
  function clear(path: string) {
    form.resetField(path);
    form.setFieldValue(path, defaultValues[path] ?? "", { dontUpdateMeta: true, dontValidate: true }); // cspell:ignore dont
  }

  const currentCountry = useSelector(form.store, ({ values }) => values.address_country ?? "");

  const canContinue = useSelector(form.store, ({ values, fieldMeta }) => {
    if (fields.some((field) => fieldMeta[field.path]?.errors.some((error) => !!error))) return false;
    const filled = (path: string) => !!values[path]?.trim();
    if (isUSD) {
      const addressTouched = address.some((f) => filled(f.path));
      const addressComplete = [
        "address_streetLine1",
        "address_city",
        "address_state",
        "address_postalCode",
        "address_country",
      ].every((p) => filled(p));
      if (addressTouched && !addressComplete) return false;
      const accountTouched = filled("account_routingNumber") || filled("account_checkingOrSavings");
      return accountTouched || addressComplete;
    }
    return !fields.some((field) => !field.optional && !filled(field.path));
  });

  if (typeof currency !== "string" || !isValidCurrency(currency) || typeof id !== "string") {
    return <Redirect href="/send-funds" />;
  }

  const openField = openSelect ? fields.find((f) => f.path === openSelect) : undefined;

  return (
    <SafeView className="size-full bg-background" keyboard>
      <Header
        title={isUSD ? t("Update details") : t("Update address")}
        onBack={() => {
          back(() => {
            router.replace("/send-funds");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-8 px-5 pt-4 pb-8"
        contentInset={{ bottom: 12 }}
        fadingEdgeLength={{ start: 0, end: 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text footnote className="text-muted">
          {isUSD
            ? t("Update the account details and/or the address. At least one is required.")
            : t("Enter the beneficiary's complete new address. This replaces the current one.")}
        </Text>
        {sections.map((section) => (
          <View key={section.title ?? "address"} className="gap-5">
            {section.title && (
              <View className="gap-1">
                <Text headline emphasized role="heading">
                  {t(section.title)}
                </Text>
                {section.subtitle && (
                  <Text footnote className="text-muted">
                    {t(section.subtitle)}
                  </Text>
                )}
              </View>
            )}
            {section.fields.map((field) => (
              <form.Field key={field.path} name={field.path} validators={{ onChange: validator(field) }}>
                {({ state: { value, meta }, handleBlur, handleChange }) => (
                  <Field
                    label={t(field.label)}
                    optional={field.optional}
                    error={meta.isBlurred && typeof meta.errors[0] === "string" ? meta.errors[0] : undefined}
                  >
                    <FieldInput
                      {...focus(field.path)}
                      field={field}
                      value={value}
                      country={currentCountry}
                      onBlur={handleBlur}
                      onChange={handleChange}
                      onOpen={() => {
                        setOpenSelect(field.path);
                      }}
                    />
                  </Field>
                )}
              </form.Field>
            ))}
          </View>
        ))}
      </ScrollView>
      <Footer fade>
        <Button
          disabled={!canContinue}
          loading={updateMutation.isPending}
          onPress={() => {
            form.handleSubmit().catch(reportError);
          }}
        >
          <Button.Label>{t("Save changes")}</Button.Label>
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

const errorMessages: Partial<Record<ErrorCode, ParseKeys>> = {
  "external account not found": "This contact no longer exists",
  "not approved": "Your identity isn't approved for this currency yet",
  "not started": "You still need to finish opening your account in this currency",
  "no credential": "Session expired, please log in again",
};

import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useForm } from "@tanstack/react-form";
import { parse, safeParse } from "valibot";

import chain from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import { Check } from "../../generated/icons/check";
import reportError from "../../utils/report-error";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextInput from "../shared/text-input";

export default function ReceiverSheet({
  onChange,
  onClose,
  open,
  receiver,
}: {
  onChange: (receiver?: Address) => void;
  onClose: () => void;
  open: boolean;
  receiver?: string;
}) {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { receiver: receiver ?? "" },
    onSubmit: ({ value }) => {
      onChange(parse(Address, value.receiver.trim()));
      onClose();
    },
  });
  return (
    <InfoSheet popover open={open} title={t("Where you receive it")} onClose={onClose}>
      <Row
        role="radio"
        aria-checked={!receiver}
        className="-mx-3 web:desktop:mx-0"
        title={t("Your Exa account")}
        trailing={receiver ? null : <Check size={20} />}
        onPress={() => {
          form.reset({ receiver: "" });
          onChange();
          onClose();
        }}
      />
      <form.Field name="receiver">
        {({ state: { value }, handleBlur, handleChange }) => {
          const invalid = value.trim().length > 6 && !safeParse(Address, value.trim()).success;
          return (
            <View className="gap-2">
              <Text subHeadline>{t("Another address on {{chain}}", { chain: chain.name })}</Text>
              <TextInput
                aria-label={t("Another address on {{chain}}", { chain: chain.name })}
                aria-invalid={invalid}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="0x"
                spellCheck={false}
                value={value}
                onBlur={handleBlur}
                onChangeText={handleChange}
              />
              <Text footnote role={invalid ? "alert" : undefined} className={invalid ? "text-danger" : "text-muted"}>
                {invalid
                  ? t("The address isn't valid. It has to start with 0x and have 42 characters.")
                  : t("If the address isn't yours or is on another network, the funds can't be recovered.")}
              </Text>
            </View>
          );
        }}
      </form.Field>
      <form.Subscribe selector={({ values }) => safeParse(Address, values.receiver.trim()).success}>
        {(valid) => (
          <Button
            disabled={!valid}
            onPress={() => {
              form.handleSubmit().catch(reportError);
            }}
          >
            <Button.Label>{t("Use this address")}</Button.Label>
          </Button>
        )}
      </form.Subscribe>
    </InfoSheet>
  );
}

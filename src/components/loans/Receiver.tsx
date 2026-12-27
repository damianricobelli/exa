import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useForm, useSelector } from "@tanstack/react-form";
import { parse, safeParse } from "valibot";

import chain from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import { Check } from "../../generated/icons/Check";
import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TextInput from "../shared/TextInput";

export default function Receiver() {
  const router = useRouter();
  const { t } = useTranslation();
  const { address, isConnecting, isReconnecting } = useAccount();
  const params = useLocalSearchParams();
  const { market, amount, installments, maturity, receiver: preset } = parse(Loan, params);
  const { market: asset, markets } = useAsset(market);

  const external =
    params.external === undefined ? preset !== undefined && preset !== address : params.external === "true";

  const restored = useDraft("loan/receiver", (): string => receiver);
  const form = useForm({
    defaultValues: { receiver: restored ?? preset ?? "" },
    onSubmit: ({ value }) => {
      const parsed = safeParse(Address, external ? value.receiver : address);
      if (!parsed.success) {
        toast.error(t("Invalid address"), { duration: 1000 });
        return;
      }
      router.dismissTo({
        pathname: "/loan/review",
        params: {
          market,
          amount: String(amount),
          installments: String(installments),
          maturity: String(maturity),
          receiver: parsed.output,
        },
      });
    },
  });

  const receiver = useSelector(form.store, (state) => state.values.receiver);
  const isValid = useSelector(form.store, (state) => state.isValid);

  if (!market || !amount || !installments || !maturity || (markets && !asset)) return <Redirect href="/loan" />;
  if (preset !== undefined && !address && (isConnecting || isReconnecting)) {
    return (
      <SafeView className="size-full justify-center items-center">
        <ExaSpinner />
      </SafeView>
    );
  }
  return (
    <SafeView className="size-full bg-background" keyboard>
      <Header
        title={t("Receive in")}
        article="11541409"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else
            router.replace({
              pathname: "/loan/review",
              params: {
                market,
                amount: String(amount),
                installments: String(installments),
                maturity: String(maturity),
              },
            });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
        <View role="radiogroup">
          {[false, true].map((option) => (
            <Row
              key={String(option)}
              role="radio"
              aria-checked={external === option}
              title={option ? t("External address on {{chain}}", { chain: chain.name }) : t("Your Exa account")}
              trailing={external === option ? <Check size={20} className="text-link" /> : null}
              onPress={() => {
                router.setParams({ external: String(option) });
                if (option) form.setFieldValue("receiver", "");
              }}
            />
          ))}
        </View>
        {external && (
          <View className="gap-3 px-4">
            <form.Field name="receiver" validators={{ onChange: Address }}>
              {({ state: { value }, handleBlur, handleChange }) => (
                <View className="flex-row items-center gap-2">
                  <TextInput
                    className="flex-1"
                    aria-label={t("Enter receiver address")}
                    placeholder={t("Enter receiver address")}
                    value={value}
                    onBlur={handleBlur}
                    onChangeText={handleChange}
                    autoCapitalize="none"
                  />
                  <IconButton
                    icon={ClipboardPaste}
                    aria-label={t("Paste")}
                    onPress={() => {
                      getStringAsync()
                        .then((text) => {
                          handleChange(text.trim());
                        })
                        .catch(reportError);
                    }}
                  />
                </View>
              )}
            </form.Field>
            <Text footnote className="text-muted">
              <Trans
                i18nKey="Send funds only to {{chain}} addresses. Sending assets to any other network will cause irreversible loss of funds. Arrival time ≈ 5 min.<learn> Learn more about sending funds.</learn>"
                values={{ chain: chain.name }}
                components={{
                  learn: (
                    <Text
                      role="link"
                      footnote
                      className="text-link"
                      onPress={() => {
                        presentArticle("9056481").catch(reportError);
                      }}
                    />
                  ),
                }}
              />
            </Text>
          </View>
        )}
      </ScrollView>
      <View className="px-4 pb-4">
        <Button
          disabled={external ? !receiver || !isValid : !address}
          onPress={() => {
            form.handleSubmit().catch(reportError);
          }}
        >
          <Button.Label>{t("Use this account")}</Button.Label>
        </Button>
      </View>
    </SafeView>
  );
}

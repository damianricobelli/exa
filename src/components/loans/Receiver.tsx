import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { useForm, useStore } from "@tanstack/react-form";
import { parse, safeParse } from "valibot";

import chain from "@exactly/common/generated/chain";
import { Address } from "@exactly/common/validation";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import useInsets from "../../utils/useInsets";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TextInput from "../shared/TextInput";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function Receiver() {
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();
  const { address, isConnecting, isReconnecting } = useAccount();
  const params = useLocalSearchParams();
  const { market, amount, installments, maturity, receiver: preset } = parse(Loan, params);
  const { market: asset, markets } = useAsset(market);
  const symbol = asset?.symbol.slice(3) === "WETH" ? "ETH" : asset?.symbol.slice(3);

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
      router.push({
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

  const receiver = useStore(form.store, (state) => state.values.receiver);
  const isValid = useStore(form.store, (state) => state.isValid);

  if (!market || !amount || !installments || !maturity || (markets && !asset)) return <Redirect href="/loan" />;
  if (preset !== undefined && !address && (isConnecting || isReconnecting)) {
    return (
      <SafeView className="size-full justify-center items-center">
        <ExaSpinner />
      </SafeView>
    );
  }
  return (
    <SafeView className="size-full pb-0" keyboard>
      <View className="p-4 flex-row gap-3 pb-4 justify-between items-center">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace({
              pathname: "/loan/maturity",
              params: {
                market,
                amount: String(amount),
                installments: String(installments),
                maturity: String(maturity),
              },
            });
          }}
        />
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle("11541409").catch(reportError);
          }}
        />
      </View>
      <ScrollView
        className="bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="grow"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      >
        <View className="p-4 gap-4 flex-1 justify-between">
          <View className="gap-8">
            <View className="gap-5">
              <Text emphasized body>
                {t("Select where to receive the funding")}
              </Text>
              <View className="gap-2">
                <Pressable
                  className={cn(
                    "flex-row min-h-18 rounded-xl items-center p-4 flex-1 gap-4",
                    external ? "bg-surface" : "bg-accent-soft",
                  )}
                  onPress={() => {
                    router.setParams({ external: "false" });
                  }}
                >
                  <View
                    className={cn(
                      "flex-row w-5 h-5 rounded-xl items-center justify-center",
                      external ? "bg-surface-secondary" : "bg-accent",
                    )}
                  >
                    {!external && <Check size={12} className="text-accent-foreground" />}
                  </View>
                  <View className="gap-0.5 flex-1">
                    <Text headline>{t("Your Exa account")}</Text>
                    <Text footnote className="text-muted">
                      {t("Deposit {{symbol}} into your Exa App wallet", { symbol })}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  className={cn(
                    "flex-row min-h-18 rounded-xl items-center p-4 flex-1 gap-4",
                    external ? "bg-accent-soft" : "bg-surface",
                  )}
                  onPress={() => {
                    router.setParams({ external: "true" });
                    form.setFieldValue("receiver", "");
                  }}
                >
                  <View
                    className={cn(
                      "flex-row w-5 h-5 rounded-xl items-center justify-center",
                      external ? "bg-accent" : "bg-surface-secondary",
                    )}
                  >
                    {external && <Check size={12} className="text-accent-foreground" />}
                  </View>
                  <View className="gap-0.5 flex-1">
                    <Text headline>{t("External address on {{chain}}", { chain: chain.name })}</Text>
                    <Text footnote className="text-muted">
                      {t("Deposit {{symbol}} directly to an external wallet", { symbol })}
                    </Text>
                  </View>
                </Pressable>
                {external && (
                  <form.Field name="receiver" validators={{ onChange: Address }}>
                    {({ state: { value }, handleChange, setValue }) => {
                      return (
                        <View className="flex-row items-center gap-2">
                          <TextInput
                            className="flex-1"
                            placeholder={t("Enter receiver address")}
                            value={value}
                            onChangeText={handleChange}
                            autoCapitalize="none"
                          />
                          <Button
                            variant="outline"
                            className="px-4"
                            aria-label={t("Paste")}
                            onPress={() => {
                              getStringAsync()
                                .then((text) => {
                                  setValue(text);
                                })
                                .catch(reportError);
                            }}
                          >
                            <ClipboardPaste size={20} />
                          </Button>
                        </View>
                      );
                    }}
                  </form.Field>
                )}
              </View>
            </View>
          </View>
          <View className="gap-5">
            {external && (
              <View className="gap-5">
                <Separator className="border-border" />
                <View className="flex-row gap-2 items-center">
                  <TriangleAlert size={16} className="text-warning" />
                  <Text caption2 className="text-subtle flex-1">
                    <Trans
                      i18nKey="Send funds only to {{chain}} addresses. Sending assets to any other network will cause irreversible loss of funds. Arrival time ≈ 5 min.<learn> Learn more about sending funds.</learn>"
                      values={{ chain: chain.name }}
                      components={{
                        learn: (
                          <Text
                            role="link"
                            caption2
                            emphasized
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
              </View>
            )}
            <Button
              onPress={() => {
                form.handleSubmit().catch(reportError);
              }}
              disabled={external ? !receiver || !isValid : !address}
            >
              <Button.Label>{t("Review loan terms")}</Button.Label>
            </Button>
          </View>
        </View>
      </ScrollView>
    </SafeView>
  );
}

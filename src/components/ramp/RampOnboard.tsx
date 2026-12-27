import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import AssetHero from "./AssetHero";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { bridgeMethods, isValidCurrency } from "../../utils/currencies";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function RampOnboard({ direction }: { direction: "offramp" | "onramp" }) {
  const { t } = useTranslation();
  const router = useRouter();
  const offramp = direction === "offramp";

  const {
    currency: currencyParameter,
    network: networkParameter,
    provider: providerParameter,
  } = useLocalSearchParams();
  const currency = typeof currencyParameter === "string" ? currencyParameter : "";
  const network = typeof networkParameter === "string" ? networkParameter : "";
  const provider = typeof providerParameter === "string" ? providerParameter : "";
  const validCurrency = isValidCurrency(currency);
  const isCrypto = !!network;
  const validProvider = provider === "bridge" || provider === "manteca";
  const validSelection = offramp ? validCurrency && !isCrypto : validCurrency || (!!currency && isCrypto);

  if (!validProvider || !validSelection) {
    return <Redirect href={offramp ? "/send-funds" : "/add-funds"} />;
  }

  const method = currency in bridgeMethods ? bridgeMethods[currency as keyof typeof bridgeMethods] : undefined;

  return (
    <SafeView className="size-full">
      <View className="gap-5 size-full p-4">
        <View className="gap-5">
          <View className="flex-row gap-3 justify-between items-center">
            <IconButton
              icon={ArrowLeft}
              aria-label={t("Back")}
              onBack={() => {
                if (router.canGoBack()) router.back();
                else router.dismissTo(offramp ? "/send-funds" : "/(main)/(home)");
              }}
            />
          </View>
        </View>
        <View className="flex-1 gap-5">
          <View className="flex-1 p-4 gap-8">
            <View className="flex-1 justify-center">
              <AssetHero direction={direction} currency={currency || undefined} network={network || undefined} />
              <ScrollView className="grow-0 shrink-0 max-h-full">
                <View className="gap-4 self-center">
                  <Text title emphasized className="text-center text-link">
                    {offramp
                      ? isCrypto
                        ? t("Send {{crypto}} to {{network}}", { crypto: currency, network })
                        : t("Send {{currency}} using your USDC", { currency })
                      : isCrypto
                        ? t("Deposit {{crypto}} via {{network}}", { crypto: currency, network })
                        : currency === "EUR"
                          ? t("Receive USDC from euro transfers")
                          : t("Turn {{currency}} transfers to onchain USDC", { currency })}
                  </Text>
                  <Text className="text-subtle text-center" footnote>
                    {offramp
                      ? isCrypto
                        ? t("Send USDC from your Exa account and receive {{crypto}} on {{network}}.", {
                            crypto: currency,
                            network,
                          })
                        : method
                          ? t(
                              "Transfer USDC to a bank account via {{method}}. Add the beneficiary's bank details to start.",
                              { method: t(method) },
                            )
                          : t("Transfer USDC to a bank account. Add the beneficiary's bank details to start.")
                      : isCrypto
                        ? t("Send {{crypto}} on {{network}} and receive funds in your Exa account.", {
                            crypto: currency,
                            network,
                          })
                        : currency === "EUR"
                          ? t(
                              "Get paid in euros by any company, or transfer from a bank account in your name. Everything arrives as USDC.",
                            )
                          : t(
                              "Transfer from accounts in your name and automatically receive USDC in your Exa account.",
                            )}
                  </Text>
                </View>
              </ScrollView>
            </View>
          </View>
        </View>

        <View className="gap-5">
          <Button
            onPress={() => {
              router.push({
                pathname: offramp ? "/send-funds/fees" : "/add-funds/fees",
                params: { currency, provider, ...(network && { network }) },
              });
            }}
          >
            <Button.Label>{t("Continue")}</Button.Label>
          </Button>
          {offramp && (
            <Text
              className="text-link text-center"
              emphasized
              footnote
              onPress={() => {
                presentArticle("8950801").catch(reportError);
              }}
            >
              {t("Learn more about transfer times")}
            </Text>
          )}
        </View>
      </View>
    </SafeView>
  );
}

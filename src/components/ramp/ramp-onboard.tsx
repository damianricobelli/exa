import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { currencies, isValidCurrency } from "../../utils/currencies";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import useBack from "../../utils/use-back";
import useRampOnboarding from "../../utils/use-ramp-onboarding";
import RampWebView from "../add-funds/ramp-web-view";
import Footer from "../shared/footer";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

export default function RampOnboard({ direction }: { direction: "offramp" | "onramp" }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const offramp = direction === "offramp";
  const parameters = useLocalSearchParams();
  const currency = typeof parameters.currency === "string" ? parameters.currency : "";
  const network = typeof parameters.network === "string" ? parameters.network : "";
  const { provider } = parameters;
  const { closeTOS, handleContinue, handleTOSRedirect, isPending, providerTOSLink, redirectURL, tosLink } =
    useRampOnboarding(direction);
  const bridge = provider === "bridge";
  const info = isValidCurrency(currency) ? currencies[currency] : undefined;

  if ((!bridge && provider !== "manteca") || (!info && (offramp || !currency || !network))) {
    return <Redirect href={offramp ? "/send-funds" : "/add-funds"} />;
  }

  if (tosLink) {
    return (
      <SafeView className="size-full bg-background">
        <Header
          title=""
          onBack={() => {
            closeTOS();
          }}
        />
        <RampWebView
          uri={tosLink}
          redirectURL={redirectURL}
          onRedirect={handleTOSRedirect}
          onError={() => {
            closeTOS(true);
            toast.error(t("We couldn't open the verification. Please try again."));
          }}
        />
      </SafeView>
    );
  }

  const name = info ? t(info.shortName) : currency;
  const money = info ? name.toLocaleLowerCase(language) : currency;
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={name}
        onBack={() => {
          back(() => {
            router.dismissTo(offramp ? "/send-funds" : "/add-funds");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-5 pb-4">
        <View className="gap-3">
          <Text title emphasized role="heading">
            {offramp
              ? t("Send {{currency}} to any bank account", { currency: money })
              : network
                ? t("Receive {{currency}} on {{network}}", { currency: money, network })
                : t("Receive {{currency}} with details in your name", { currency: money })}
          </Text>
          <Text footnote className="text-muted">
            {offramp ? t("You pay with your USDC.") : t("Everything you're sent arrives as USDC.")}
          </Text>
        </View>
        <View>
          <Term label={t("Open the account")} value={t("Free")} />
          <Term label={t("Per month")} value={t("Free")} />
          <Term
            label={offramp ? t("For each transfer") : t("For each deposit")}
            value={offramp && !bridge ? t("Included in the rate") : t("Free")}
          />
        </View>
        <Text footnote className="text-muted">
          <Trans
            i18nKey="The account is provided by {{provider}}. By opening it you accept its <terms>terms</terms>. Exa Labs SAS does not custody fiat funds."
            values={{ provider: bridge ? "Bridge" : "Manteca (Sixalime SAS)" }}
            components={{
              terms: (
                <Text
                  footnote
                  role="link"
                  className="text-link"
                  onPress={() => {
                    openBrowser(
                      `https://help.exactly.app/${language.split("-")[0] ?? "en"}/articles/${bridge ? "13862897-bridge-terms-and-conditions" : "13616694-fiat-on-ramp-terms-and-conditions"}`,
                    ).catch(reportError);
                  }}
                />
              ),
            }}
          />
        </Text>
      </ScrollView>
      <Footer>
        <Button
          disabled={bridge && !providerTOSLink}
          loading={isPending}
          onPress={() => {
            handleContinue().catch(reportError);
          }}
        >
          <Button.Label>{isPending ? t("Opening") : t("Accept and open account")}</Button.Label>
        </Button>
      </Footer>
    </SafeView>
  );
}

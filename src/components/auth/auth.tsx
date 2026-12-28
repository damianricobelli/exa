import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import { useRouter } from "expo-router";

import { AddMiniApp, sdk } from "@farcaster/miniapp-sdk";
import { TimeToFullDisplay } from "@sentry/react-native";
import { useQuery } from "@tanstack/react-query";
import { array, is, string } from "valibot";

import tenants from "@exactly/common/tenants";

import Door from "./door";
import SignInDialog from "./sign-in-dialog";
import Logo from "../../assets/images/logo.svg";
import { Fingerprint } from "../../generated/icons/fingerprint";
import { Headset } from "../../generated/icons/headset";
import { loginUnidentified, present } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import { origin } from "../../utils/server";
import useAuth, { isPasskeyEnabled } from "../../utils/use-auth";
import useColor from "../../utils/use-color";
import useDesktop from "../../utils/use-desktop";
import Footer from "../shared/footer";
import IconButton from "../shared/icon-button";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

import type { EmbeddingContext } from "../../utils/query-client";

export default function Auth() {
  const router = useRouter();
  const { t } = useTranslation();
  const desktop = useDesktop();
  const foreground = useColor("foreground");
  const { data: isMiniApp } = useQuery({ queryKey: ["is-miniapp"] });
  const { data: isOwnerAvailable, isPending: loadingOwner } = useQuery({ queryKey: ["is-owner-available"] });
  const { data: embeddingContext, isPending: loadingContext } = useQuery<EmbeddingContext>({
    queryKey: ["embedding-context"],
  });
  const { signIn, dialog, isPending } = useAuth(() => {
    if (isMiniApp) addMiniApp(embeddingContext).catch(reportError);
  });
  const loading = isPending || loadingContext || loadingOwner;
  const passkey = !embeddingContext && isPasskeyEnabled;
  const title = business ? t("One Visa card for every business expense") : t("Your assets earn while you spend them");
  const description = business
    ? t("Pay for ads, software and cloud services, with accounts in dollars and euros. You don't need a US company.")
    : t("With a free Visa Signature card and accounts in dollars and euros.");
  const actions = (
    <>
      <Button
        className="web:desktop:min-h-13.5"
        loading={loading}
        onPress={() => {
          signIn({ method: passkey ? "webauthn" : "siwe" });
        }}
      >
        {!loading && passkey && <Fingerprint size={20} className="text-accent-foreground" />}
        <Button.Label>{passkey ? t("Sign in with passkey") : t("Sign in")}</Button.Label>
      </Button>
      {passkey && (
        <Button
          variant="secondary"
          className="web:desktop:min-h-13.5"
          disabled={loading}
          onPress={() => {
            router.navigate("/passkeys");
          }}
        >
          <Button.Label>{t("Create account")}</Button.Label>
        </Button>
      )}
      {passkey && !!isOwnerAvailable && (
        <TextButton
          footnote
          className="leading-11"
          disabled={loading}
          onPress={() => {
            signIn({ method: "siwe" });
          }}
        >
          {t("Sign in with another wallet")}
        </TextButton>
      )}
    </>
  );
  if (desktop) {
    return (
      <Door business={business}>
        <Text
          emphasized
          role="heading"
          className="text-[clamp(2.25rem,3.6vw,3.25rem)] leading-[1.08] tracking-tight web:text-balance"
        >
          {title}
        </Text>
        <Text className="text-[1.125rem] leading-[1.45] text-muted">{description}</Text>
        <View className="mt-4 gap-2.5 self-stretch">{actions}</View>
        <SignInDialog {...dialog} />
        <TimeToFullDisplay ready={!loadingContext && !loadingOwner} />
      </Door>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="h-15 flex-row items-center justify-end px-4">
        {!loadingContext && !embeddingContext && (
          <IconButton
            icon={Headset}
            aria-label={t("Talk to support")}
            onPress={() => {
              loginUnidentified().then(present).catch(reportError);
            }}
          />
        )}
      </View>
      <View className="flex-1 items-center justify-center gap-3 px-5">
        <View className="mb-3">
          <Logo width={72} height={72} color={foreground} />
        </View>
        <Text title emphasized role="heading" className="max-w-80 text-center">
          {title}
        </Text>
        <Text footnote className="max-w-80 text-center text-muted">
          {description}
        </Text>
      </View>
      <Footer>{actions}</Footer>
      <SignInDialog {...dialog} />
      <TimeToFullDisplay ready={!loadingContext && !loadingOwner} />
    </SafeView>
  );
}

const business = Platform.OS === "web" && Object.hasOwn(tenants, origin);

async function addMiniApp(host: EmbeddingContext | undefined) {
  try {
    const capabilities = await sdk.getCapabilities().catch(() => undefined);
    if (!is(array(string()), capabilities) || !capabilities.includes("actions.addMiniApp")) return;
    await sdk.actions.addMiniApp();
  } catch (error) {
    if (error instanceof AddMiniApp.RejectedByUser) return;
    reportError(error, { level: "warning", tags: { host } });
  }
}

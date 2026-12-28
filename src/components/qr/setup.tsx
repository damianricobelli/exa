import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";

import { availabilityOptions } from "./rates";
import { CircleAlert } from "../../generated/icons/circle-alert";
import errorToast from "../../utils/error-toast";
import { present } from "../../utils/intercom";
import { startMantecaKYC } from "../../utils/persona";
import queryClient, { APIError } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { addPayTaxId, startPayDocument } from "../../utils/server";
import useBack from "../../utils/use-back";
import useDraft from "../../utils/use-draft";
import useTimeZone from "../../utils/use-time-zone";
import Footer from "../shared/footer";
import Header from "../shared/header";
import NumberInput from "../shared/number-input";
import Prompt from "../shared/prompt";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Setup() {
  const router = useRouter();
  const back = useBack();
  const { t } = useTranslation();
  const timeZone = useTimeZone();
  const { data: pay, refetch, isError, isFetching } = useQuery(availabilityOptions(timeZone));
  const { resume } = useLocalSearchParams();
  const resuming = resume === "1" && router.canGoBack();
  const restored = useDraft("qr/setup/tin", (): string => tin);
  const [tin, setTin] = useState(restored ?? "");
  const [invalid, setInvalid] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [support, setSupport] = useState(false);

  useEffect(() => {
    if (!verifying) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refetch().catch(reportError);
    });
    return () => {
      subscription.remove();
    };
  }, [verifying, refetch]);

  useEffect(() => {
    if (pay?.available && resuming) router.back();
  }, [pay?.available, resuming, router]);

  function close() {
    back(() => {
      router.replace("/(main)/(tabs)");
    });
  }

  const { mutate: addTaxId, isPending: adding } = useMutation({
    mutationFn: () => addPayTaxId(tin),
    onSuccess(availability) {
      queryClient.setQueryData(availabilityOptions(timeZone).queryKey, availability);
    },
    onError(error) {
      if (error instanceof APIError && error.text === "bad tax id") {
        setInvalid(true);
        return;
      }
      reportError(error);
      if (error instanceof APIError && error.text === "tax id exists") setSupport(true);
      else if (error instanceof APIError && error.text === "not needed") refetch().catch(reportError);
      else errorToast(error, t("We couldn't set up QR payments. Please try again."));
    },
  });

  const { mutate: addDocument, isPending: starting } = useMutation({
    async mutationFn() {
      const started = await startPayDocument();
      if ("code" in started) return true;
      const result = await startMantecaKYC(started);
      if (result.status === "error") throw new Error("pay document inquiry failed");
      return result.status === "complete";
    },
    onSuccess(submitted) {
      if (!submitted) return;
      setVerifying(true);
      refetch().catch(reportError);
    },
    onError(error) {
      reportError(error);
      if (error instanceof APIError && error.text === "failed") setSupport(true);
      else if (error instanceof APIError && error.text === "not needed") refetch().catch(reportError);
      else errorToast(error, t("We couldn't set up QR payments. Please try again."));
    },
  });

  if (pay?.available) return resuming ? null : <Redirect href="/qr" />;
  if (pay && !pay.step) return <Redirect href="/(main)/(tabs)" />;
  if (!pay || verifying) {
    return (
      <SafeView className="size-full bg-background">
        <Header title={t("Pay with QR")} onBack={close} />
        {verifying ? (
          <Prompt
            title={t("We’re verifying your document")}
            description={t("You’ll be able to pay with QR once it’s verified.")}
          >
            <Button variant="secondary" onPress={close}>
              <Button.Label>{t("Back to home")}</Button.Label>
            </Button>
          </Prompt>
        ) : isError ? (
          <Prompt
            icon={CircleAlert}
            title={t("Something’s not working as expected")}
            description={t("Try again in a moment")}
          >
            <Button
              loading={isFetching}
              onPress={() => {
                refetch().catch(reportError);
              }}
            >
              <Button.Label>{t("Try again")}</Button.Label>
            </Button>
          </Prompt>
        ) : (
          <Prompt title={t("Checking your documents")} />
        )}
      </SafeView>
    );
  }

  const tax = pay.step === "cuit";
  const problem = invalid
    ? t("This CUIT or CUIL isn’t valid. Check the number and try again.")
    : support
      ? tax
        ? t("We couldn’t add this CUIT or CUIL. Contact support so we can check what happened.")
        : t("We couldn’t verify your document. Contact support so we can check what happened.")
      : undefined;
  return (
    <SafeView className="size-full bg-background" keyboard>
      <Header title={t("Pay with QR")} onBack={close} />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 px-5 pt-4 pb-4"
      >
        <Text title emphasized role="heading">
          {tax ? t("Add your CUIT or CUIL to pay with QR") : t("Add your ID or passport to pay with QR")}
        </Text>
        <Text subHeadline className="text-muted">
          {tax
            ? t("Merchants need your tax ID to accept the payment.")
            : t("Merchants need a national ID or passport to accept the payment.")}
        </Text>
        {tax && (
          <NumberInput
            className="mt-4"
            aria-label={t("CUIT or CUIL")}
            aria-invalid={invalid}
            placeholder="00-00000000-0"
            value={tin}
            onChangeText={(value) => {
              setTin(value);
              setInvalid(false);
            }}
          />
        )}
        <View className="min-h-11">
          {problem && (
            <Text role="alert" footnote className="text-danger">
              {problem}
            </Text>
          )}
        </View>
      </ScrollView>
      <Footer>
        <Button
          disabled={tax && tin.replaceAll(/\D/g, "").length !== 11}
          loading={adding || starting}
          onPress={() => {
            if (tax) addTaxId();
            else addDocument();
          }}
        >
          <Button.Label>{tax ? t("Continue") : t("Add document")}</Button.Label>
        </Button>
        {support && (
          <Button
            variant="secondary"
            onPress={() => {
              present().catch(reportError);
            }}
          >
            <Button.Label>{t("Contact support")}</Button.Label>
          </Button>
        )}
      </Footer>
    </SafeView>
  );
}

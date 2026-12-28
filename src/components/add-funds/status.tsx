import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { spanToJSON, startNewTrace } from "@sentry/browser";
import { startInactiveSpan, type Span } from "@sentry/react-native";
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";

import RampWebView from "./ramp-web-view";
import { Camera } from "../../generated/icons/camera";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { FileText } from "../../generated/icons/file-text";
import { Globe } from "../../generated/icons/globe";
import { Hourglass } from "../../generated/icons/hourglass";
import completeOnboarding, { livenessResult, onboardingIntentKey } from "../../utils/complete-onboarding";
import { currencies, isValidCurrency } from "../../utils/currencies";
import { newMessage } from "../../utils/intercom";
import { isDestination, offrampCurrency } from "../../utils/offramp";
import openBrowser from "../../utils/open-browser";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { getBridgeLink, getRampProviders, origin, startRampOnboarding, type RampProviders } from "../../utils/server";
import { toast } from "../../utils/toast";
import Header from "../shared/header";
import Prompt from "../shared/prompt";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";

export default function Status() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();

  const { currency, network, status, pending, poll, provider, direction, liveness } = useLocalSearchParams<{
    currency?: string;
    direction?: string;
    liveness?: string;
    network?: string;
    pending?: string;
    poll?: string;
    provider?: string;
    status: string;
  }>();
  const validCurrency = isValidCurrency(currency);
  const isCrypto = !!network;
  const isOnboarding = status === "ONBOARDING";
  const isPending = pending === "true";
  const offramp = direction === "offramp";
  const ramp = offramp ? "offramp" : "onramp";
  const typedProvider = provider === "bridge" || (offramp && provider !== "manteca") ? "bridge" : "manteca";
  const intentKey = onboardingIntentKey(typedProvider, ramp);
  const intent = queryClient.getQueryData<{ acceptedTermsId?: string }>(intentKey);
  const acceptedTermsId = intent?.acceptedTermsId;

  const [timedOut, setTimedOut] = useState(!isPending);
  const traceRef = useRef<Span>(undefined);
  useEffect(() => {
    const key = ["ramp", "trace", typedProvider, ramp];
    const link = queryClient.getQueryData<Span>(key);
    queryClient.removeQueries({ queryKey: key, exact: true });
    if (!isOnboarding && !isPending && status !== "CONTACT_SUPPORT") return;
    const attributes = {
      "ramp.provider": typedProvider,
      "ramp.direction": ramp,
      "ramp.currency": currency,
      "ramp.network": network,
      "ramp.status": status,
      "ramp.pending": isPending,
    };
    const root = link
      ? startInactiveSpan({
          name: "ramp.status",
          op: "ramp.status",
          attributes,
          parentSpan: link,
          forceTransaction: true,
        })
      : startNewTrace(() => startInactiveSpan({ name: "ramp.status", op: "ramp.status", attributes }));
    traceRef.current = root;
    return () => {
      if (!spanToJSON(root).status) root.setStatus({ code: 2, message: "cancelled" });
      root.end();
    };
  }, []); // eslint-disable-line @eslint-react/exhaustive-deps -- one trace per visit
  const [verificationURI, setVerificationURI] = useState<string>();
  useEffect(() => {
    if (!verificationURI) return;
    return () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "providers"] }).catch(reportError);
    };
  }, [verificationURI]);
  useEffect(() => {
    if (!isPending) return;
    const timeout = setTimeout(() => setTimedOut(true), 5000);
    return () => clearTimeout(timeout);
  }, [isPending]);

  const { data: countryCode } = useQuery<string>({ queryKey: ["user", "country"] });
  const redirectURL = `${origin}/${offramp ? "send-funds" : "add-funds"}`;
  const providersOptions = {
    queryKey: ["ramp", "providers", countryCode, redirectURL],
    queryFn: () => getRampProviders(countryCode, redirectURL),
  };
  const repairKey = ["ramp", "repair", typedProvider, ramp, currency];
  const { data: repair } = useQuery<"done" | "review" | null>({
    queryKey: repairKey,
    queryFn: () => null,
    initialData: null,
    staleTime: Infinity,
  });
  function blocked(data?: RampProviders) {
    if (!currency || !isOnboarding || typedProvider !== "bridge" || data?.bridge.status !== "ACTIVE") return;
    return {
      review:
        "reviewCurrencies" in data.bridge &&
        !!(data.bridge.reviewCurrencies?.[offramp ? "off" : "on"] as readonly string[] | undefined)?.includes(currency),
      kyc:
        "kycCurrencies" in data.bridge &&
        !!(data.bridge.kycCurrencies?.[offramp ? "off" : "on"] as readonly string[] | undefined)?.includes(currency),
    };
  }
  const {
    data: providers,
    isFetching,
    isFetchedAfterMount,
  } = useQuery({
    ...providersOptions,
    enabled: (isPending ? timedOut : isOnboarding) && !!countryCode,
  });
  const bridge = providers?.bridge;
  const kycLink = bridge && "kycLink" in bridge ? bridge.kycLink : undefined;
  const providerStatus = providers?.[typedProvider].status;
  const blocking = blocked(providers);
  const inReview = !!blocking && (blocking.review || (repair === "review" && blocking.kyc));
  const needsMoreInfo =
    isOnboarding &&
    typedProvider === "bridge" &&
    kycLink !== undefined &&
    !inReview &&
    (providerStatus !== "ACTIVE" || !!blocking?.kyc);
  const needsSupport = status === "CONTACT_SUPPORT" || providerStatus === "CONTACT_SUPPORT";
  const [opening, setOpening] = useState(false);
  if (
    !opening &&
    isOnboarding &&
    typedProvider === "manteca" &&
    providerStatus === "ONBOARDING" &&
    (!liveness || isFetchedAfterMount)
  ) {
    setOpening(true);
  }
  const needsLiveness =
    isOnboarding &&
    typedProvider === "manteca" &&
    !opening &&
    !!intent &&
    !!liveness &&
    (providerStatus === "NOT_STARTED" || (providerStatus === undefined && liveness === "required"));
  const { data: linkOpened } = useQuery<boolean>({
    queryKey: ["ramp", "liveness", "opened"],
    queryFn: () => false,
    initialData: false,
    staleTime: Infinity,
  });
  const { data: isMiniApp } = useQuery<boolean>({ queryKey: ["is-miniapp"] });
  const {
    data: link,
    dataUpdatedAt: linkUpdatedAt,
    isFetching: fetchingLink,
    isStale: staleLink,
  } = useQuery({
    queryKey: ["ramp", "liveness", "manteca"],
    queryFn: async ({ signal }) => {
      const result = livenessResult(await startRampOnboarding({ provider: "manteca" }, undefined, { signal }));
      if (result?.code === "liveness pending" && !signal.aborted)
        router.setParams({ liveness: "pending", poll: "true" });
      return result?.code === "liveness required" ? result.url : null;
    },
    enabled: Platform.OS === "web" && needsLiveness && liveness === "required" && !linkOpened,
    staleTime: 60_000,
  });
  const livenessLink = staleLink ? undefined : link;

  const pendingPollsRef = useRef(0);
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- router is stable
  const { data: onboarding } = useQuery({
    queryKey: ["ramp", "onboarding", typedProvider, acceptedTermsId, currency, network, offramp],
    queryFn:
      ((poll === "true" && !!intent) || (opening && providerStatus === "NOT_STARTED")) && currency && timedOut
        ? async ({ signal }) => {
            const result =
              (await completeOnboarding(
                router,
                currency,
                typedProvider,
                acceptedTermsId,
                network,
                offramp ? "offramp" : "onramp",
                { poll: true, signal, trace: traceRef.current },
              )) ?? null;
            pendingPollsRef.current = result === "liveness pending" ? pendingPollsRef.current + 1 : 0;
            return result;
          }
        : skipToken,
    refetchInterval: ({ state }) =>
      state.data === "liveness pending"
        ? Math.min(5000 * 2 ** Math.max(pendingPollsRef.current - 1, 0), 60_000)
        : false,
    gcTime: 0,
    meta: { events: ["kyc", "ramp"] },
  });
  useEffect(() => {
    if (onboarding === "liveness pending" && liveness !== "pending") router.setParams({ liveness: "pending" });
  }, [onboarding, liveness, router]);
  const bridgeAvailable =
    !!currency &&
    !!bridge &&
    bridge[offramp ? "off" : "on"].currencies.some(
      (item) => (typeof item === "string" ? item : item.currency) === currency,
    );

  useEffect(() => {
    if ((isOnboarding || isPending) && providerStatus === "ACTIVE" && currency) {
      if (typedProvider === "bridge" && (offramp || !isCrypto) && !bridgeAvailable) return;
      const root = traceRef.current;
      root?.setAttribute("ramp.state", "active").setStatus({ code: 1 }).end();
      queryClient.removeQueries({ queryKey: onboardingIntentKey(typedProvider, offramp ? "offramp" : "onramp") });
      if (offramp && typedProvider === "manteca") {
        router.replace({
          pathname: isDestination(
            queryClient.getQueryData<string>(["offramp", "destination"]) ?? "",
            offrampCurrency(currency),
          )
            ? "/send-funds/offramp-amount"
            : "/send-funds/destination",
          params: { currency },
        });
      } else if (offramp) {
        router.replace({ pathname: "/send-funds/new-recipient", params: { currency, provider: typedProvider } });
      } else if (isCrypto) {
        router.replace({
          pathname: "/add-funds/add-crypto",
          params: { provider: typedProvider, currency, network },
        });
      } else {
        if (root) queryClient.setQueryData(["ramp", "trace", typedProvider, "onramp"], root);
        router.replace({ pathname: "/add-funds/ramp", params: { currency, provider: typedProvider } });
      }
    }
  }, [
    isOnboarding,
    isPending,
    currency,
    isCrypto,
    network,
    router,
    typedProvider,
    offramp,
    bridgeAvailable,
    providerStatus,
  ]);

  const abortRef = useRef<AbortController>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    return () => controller.abort();
  }, []);

  const ready = !isPending || (timedOut && (!isFetching || isFetchedAfterMount));
  const shown =
    status === "NOT_AVAILABLE"
      ? "unavailable"
      : needsMoreInfo
        ? "needs info"
        : inReview
          ? "in review"
          : needsSupport
            ? "support"
            : isOnboarding
              ? "waiting"
              : "failed";
  useEffect(() => {
    if (ready) traceRef.current?.setAttribute("ramp.state", shown);
  }, [ready, shown]);

  const { mutate: verify, isPending: verifying } = useMutation({
    mutationFn: async (popup?: "browser" | null | Window) => {
      const before = queryClient.getQueryState(["ramp", "liveness", "manteca"])?.dataUpdatedAt;
      let url: string | undefined;
      try {
        if (!currency) return;
        await completeOnboarding(router, currency, "manteca", undefined, network, ramp, {
          signal: abortRef.current?.signal,
        });
        const state = queryClient.getQueryState<null | string>(["ramp", "liveness", "manteca"]);
        if (state?.data && state.dataUpdatedAt !== before) url = state.data;
      } finally {
        if (popup === "browser") {
          if (url) await openBrowser(url).then(setLinkOpened, reportError);
        } else if (popup === null) {
          if (url && openTab(url)) setLinkOpened();
          else if (url) toast.error(t("Allow pop-ups for this site, then tap again."));
        } else if (popup && url) {
          setLinkOpened();
          popup.opener = null;
          popup.location.href = url;
        } else popup?.close();
      }
    },
  });

  const { mutate: launch, isPending: launching } = useMutation({
    mutationFn: (url: string) => openBrowser(url),
    onSuccess: () => setLinkOpened(),
    onError: (error) => reportError(error),
  });

  const { mutate: openKYC, isPending: openingKYC } = useMutation({
    mutationFn: () => getBridgeLink(providersOptions, (item) => ("kycLink" in item ? item.kycLink : undefined)),
    onSuccess: setVerificationURI,
    onError: () => {
      toast.error(t("We couldn't open the verification. Please try again."));
    },
  });

  if (!validCurrency && !isCrypto) return <Redirect href={offramp ? "/send-funds" : "/add-funds"} />;

  function leave() {
    queryClient.removeQueries({ queryKey: intentKey });
    router.dismissTo(offramp ? "/send-funds" : "/add-funds");
  }

  if (verificationURI) {
    return (
      <SafeView className="size-full bg-background">
        <Header
          title=""
          onBack={() => {
            setVerificationURI(undefined);
          }}
        />
        <RampWebView
          uri={verificationURI}
          redirectURL={redirectURL}
          onRedirect={(_, completed) => {
            traceRef.current?.setAttribute("ramp.link", completed ? "complete" : "exit");
            setVerificationURI(undefined);
            if (!completed || providerStatus !== "ACTIVE") return;
            queryClient.setQueryData(repairKey, "review");
            setTimeout(() => queryClient.setQueryData(repairKey, "done"), 60_000);
          }}
          onError={() => {
            traceRef.current?.setAttribute("ramp.link", "error");
            setVerificationURI(undefined);
            toast.error(t("We couldn't open the verification. Please try again."));
          }}
        />
      </SafeView>
    );
  }

  const named = validCurrency ? t(currencies[currency].shortName).toLocaleLowerCase(language) : (currency ?? "");
  const partner = typedProvider === "bridge" ? "Bridge" : "Manteca";
  const other = (
    <Button variant="secondary" onPress={leave}>
      <Button.Label>{offramp ? t("Send another way") : t("Deposit another way")}</Button.Label>
    </Button>
  );
  return (
    <SafeView className="size-full bg-background">
      <Header title={isValidCurrency(currency) ? t(currencies[currency].shortName) : (currency ?? "")} onBack={leave} />
      <ScrollView className="flex-1" contentContainerClassName="pb-6">
        {ready ? (
          status === "NOT_AVAILABLE" ? (
            <Prompt
              icon={Globe}
              title={t("You can't receive {{currency}} for now", { currency: named })}
              description={t("Accounts in {{currency}} aren't available in your country yet.", { currency: named })}
            >
              <Button onPress={leave}>
                <Button.Label>{t("Deposit another way")}</Button.Label>
              </Button>
            </Prompt>
          ) : needsMoreInfo ? (
            <Prompt
              icon={FileText}
              title={t("Some details are missing")}
              description={
                providerStatus === "ACTIVE" && currency
                  ? t("Bridge needs a few more details to enable {{currency}}.", { currency })
                  : t("Bridge needs a few more details before creating your account.")
              }
            >
              <Button
                loading={openingKYC}
                onPress={() => {
                  openKYC();
                }}
              >
                <Button.Label>{t("Complete details")}</Button.Label>
              </Button>
            </Prompt>
          ) : needsLiveness ? (
            <Prompt
              icon={Camera}
              title={t("We need a selfie")}
              description={
                liveness === "pending"
                  ? Platform.OS === "web"
                    ? t("Your selfie check is almost ready.")
                    : t("Your selfie check is almost ready. It opens in a few seconds.")
                  : linkOpened
                    ? t("We’re checking your selfie. If you didn’t finish it, continue your verification.")
                    : t("The account provider asks for it to confirm it's you.")
              }
            >
              <Button
                loading={verifying || launching || (fetchingLink && !livenessLink)}
                disabled={verifying || launching || liveness === "pending" || (fetchingLink && !livenessLink)}
                onPress={() => {
                  if (link && liveness === "required" && Date.now() - linkUpdatedAt < 60_000) {
                    if (Platform.OS !== "web" || isMiniApp) launch(link);
                    else if (openTab(link)) setLinkOpened();
                    else toast.error(t("Allow pop-ups for this site, then tap again."));
                    return;
                  }
                  verify(Platform.OS === "web" ? (isMiniApp ? "browser" : window.open("", "_blank")) : undefined);
                }}
              >
                <Button.Label>{linkOpened ? t("Continue verification") : t("Take the selfie")}</Button.Label>
              </Button>
            </Prompt>
          ) : inReview ? (
            <Prompt
              icon={Hourglass}
              title={t("We're reviewing your details")}
              description={t("Bridge is reviewing your details. {{currency}} will be available soon.", { currency })}
            >
              {other}
            </Prompt>
          ) : isOnboarding && !needsSupport ? (
            <Prompt
              title={t("We're opening your account")}
              description={
                typedProvider === "bridge"
                  ? t("It takes a moment. You can close this screen and we'll let you know.")
                  : t("It takes a moment. You can close this screen and come back later.")
              }
            >
              {other}
            </Prompt>
          ) : (
            <Prompt
              icon={CircleAlert}
              title={t("We couldn't open the account")}
              description={t("{{provider}} couldn't verify your details. Support can tell you what happened.", {
                provider: partner,
              })}
            >
              <Button
                onPress={() => {
                  newMessage(t("I need help completing my verification")).catch(reportError);
                }}
              >
                <Button.Label>{t("Contact support")}</Button.Label>
              </Button>
              {other}
            </Prompt>
          )
        ) : (
          <Prompt title={t("We're reviewing your details")} description={t("This takes a moment.")} />
        )}
      </ScrollView>
    </SafeView>
  );
}

function openTab(url: string) {
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  return !!tab;
}

function setLinkOpened() {
  queryClient.setQueryData(["ramp", "liveness", "opened"], true);
}

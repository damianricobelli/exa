import React, { use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useFocusEffect, useRouter } from "expo-router";

import { TimeToFullDisplay } from "@sentry/react-native";
import { useQuery } from "@tanstack/react-query";
import { useBytecode } from "wagmi";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { PLATINUM_PRODUCT_ID } from "@exactly/common/panda";
import { healthFactor, WAD } from "@exactly/lib";

import ArrivalSheet from "./ArrivalSheet";
import Balance from "./Balance";
import DepositsAlert from "./DepositsAlert";
import GettingStarted from "./GettingStarted";
import HomeActions from "./HomeActions";
import HomeDisclaimer from "./HomeDisclaimer";
import LocalCurrencySheet from "./LocalCurrencySheet";
import Money from "./Money";
import PromoSheet from "./PromoSheet";
import VisaSignatureBanner from "./VisaSignatureBanner";
import VisaSignatureModal from "./VisaSignatureSheet";
import { ClockArrowUp } from "../../generated/icons/ClockArrowUp";
import { CreditCard } from "../../generated/icons/CreditCard";
import { WifiOff } from "../../generated/icons/WifiOff";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployedOptions";
import { balancesOptions } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/networkOptions";
import { isPromoActive, PROMO } from "../../utils/promo";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { check } from "../../utils/update";
import useAccount from "../../utils/useAccount";
import useBusiness from "../../utils/useBusiness";
import useCardLimit from "../../utils/useCardLimit";
import useDebts from "../../utils/useDebts";
import useDeployments from "../../utils/useDeployments";
import useDeposits from "../../utils/useDeposits";
import useDesktop from "../../utils/useDesktop";
import useIsBusiness from "../../utils/useIsBusiness";
import useKYC from "../../utils/useKYC";
import useMarkets from "../../utils/useMarkets";
import useOnline from "../../utils/useOnline";
import usePendingOperations from "../../utils/usePendingOperations";
import usePortfolio from "../../utils/usePortfolio";
import useTabPress from "../../utils/useTabPress";
import Banner from "../business/Banner";
import CardPreview from "../card/CardPreview";
import TabBarContext from "../context/TabBarContext";
import Page from "../desktop/Page";
import Split from "../desktop/Split";
import PaymentSheet from "../pay/PaymentSheet";
import AnimatedView from "../shared/AnimatedView";
import InfoAlert from "../shared/InfoAlert";
import InstallmentRow from "../shared/InstallmentRow";
import LatestActivity from "../shared/LatestActivity";
import LiquidationAlert from "../shared/LiquidationAlert";
import NextPurchasesRow from "../shared/NextPurchasesRow";
import PendingNotice from "../shared/PendingNotice";
import PluginUpgrade from "../shared/PluginUpgrade";
import ProfileHeader from "../shared/ProfileHeader";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";

import type { ActivityItem } from "../../utils/queryClient";
import type { CardDetails } from "../../utils/server";

const HEALTH_FACTOR_THRESHOLD = (WAD * 11n) / 10n;

export default function Home() {
  const business = useIsBusiness();
  const desktop = useDesktop();
  const router = useRouter();
  const { t } = useTranslation();
  const [visaSignatureModalOpen, setVisaSignatureModalOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      check().catch(reportError);
    }, []),
  );

  const { address: account } = useAccount();
  const { data: bytecode, refetch: refetchBytecode } = useBytecode({
    address: account,
    chainId: chain.id,
    query: { enabled: !!account },
  });
  const deposits = useDeposits();
  const { averageRate, allAssets, totalBalanceUSD, isPending } = usePortfolio({ deposits: deposits.data });
  const remoteChains = useMemo(
    () => [
      ...new Set(
        allAssets.flatMap(({ type, chainId }) =>
          type === "external" && chainId !== chain.id && alchemyChains.get(chainId)?.smartAccount ? [chainId] : [],
        ),
      ),
    ],
    [allAssets],
  );
  const { deployedChains, pendingChains, deployableChains } = useDeployments(account, remoteChains);
  const funded = allAssets.some(
    ({ type, chainId, usdValue }) =>
      (type === "protocol" || usdValue > 0) &&
      (type === "protocol" ||
        deployableChains.has(chainId) ||
        (!pendingChains.has(chainId) && !isUnsupported(chainId, deployedChains))),
  );

  const { data: activity, isPending: activityPending } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const {
    isProcessing,
    pending: pendingOperations,
    proposals: { refetch: refetchPendingProposals },
    settled: settledOperations,
  } = usePendingOperations();
  const { markets } = useMarkets();
  const online = useOnline();
  const { approved: isKYCApproved, status: kycStatus, isFetched: isKYCFetched } = useKYC();
  const { data: card } = useQuery<CardDetails>({
    queryKey: ["card", "details"],
    enabled: !!account && !!bytecode,
  });
  const { current, approved, requirement, refresh: refreshBusiness } = useBusiness();
  useFocusEffect(refreshBusiness);
  const {
    usage,
    pending: cardLimitPending,
    processing: cardLimitProcessing,
    period: cardLimitPeriod,
  } = useCardLimit(card);
  const [abroad] =
    activity?.flatMap((item) =>
      item.type === "panda" && item.markup && item.usdAmount > 0 && item.status !== "declined" && item.merchant.country
        ? [item.merchant.country]
        : [],
    ) ?? [];
  const onboarding = !business && isKYCFetched && (!isKYCApproved || !bytecode || card === null);

  const due = useDebts().debts.find(({ chainId, maturity }) => !isProcessing(maturity, chainId));

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const refresh = () => {
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["card", "details"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "cardLimit"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "status"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["ramp", "providers"] }),
      queryClient.invalidateQueries({ queryKey: balancesOptions(account).queryKey }),
      business ? queryClient.invalidateQueries({ queryKey: ["kyc", "panda-business"], exact: true }) : undefined,
      revalidateUnsupported(),
      account ? refetchBytecode() : undefined,
      account && bytecode ? refetchPendingProposals() : undefined,
    ]).catch(reportError);
    return refreshNetworks();
  };
  useTabPress("index", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });

  const openDebt = () => {
    if (due) router.setParams({ maturity: String(due.maturity), chainId: String(due.chainId) });
  };
  const notice = (
    <View className="gap-2 px-5 pb-2 empty:hidden">
      {online ? (
        due?.overdue ? (
          <InfoAlert
            variant="error"
            icon={ClockArrowUp}
            title={t("You have an overdue payment. Pay now to avoid additional interest.")}
            actionText={t("Pay now")}
            onPress={openDebt}
          />
        ) : markets && healthFactor(markets) < HEALTH_FACTOR_THRESHOLD ? (
          <LiquidationAlert />
        ) : deposits.failed.length > 0 ? (
          <DepositsAlert failed={deposits.failed} />
        ) : usage >= 0.9 && !cardLimitPending && !cardLimitProcessing ? (
          <InfoAlert
            icon={CreditCard}
            title={cardLimitPeriod.warning}
            onPress={() => {
              router.push("/card-limits");
            }}
          />
        ) : pendingOperations + settledOperations > 0 ? (
          <PendingNotice />
        ) : (
          <PluginUpgrade>
            {current ? (
              <AnimatedView entering={FadeIn} exiting={FadeOut}>
                <Banner
                  step={current.step}
                  title={
                    current.id === "profile"
                      ? t("Business profile")
                      : current.id === "card"
                        ? t("Get a business Exa Card")
                        : t("Enable bank transfers")
                  }
                  description={
                    current.step === "pending"
                      ? current.id === "card" && requirement === "terms"
                        ? t("Your business is approved. Accept the terms to continue.")
                        : current.id === "card" && requirement === "representative"
                          ? t("Add the details of the person who will use the card.")
                          : t("Verify your business")
                      : current.step === "review"
                        ? current.id === "card" && approved
                          ? t("We’re reviewing the card user. Your card will be issued once approved.")
                          : t("Review takes 3 to 5 business days.")
                        : current.step === "failed" || current.step === "unavailable"
                          ? t("Contact support to continue.")
                          : t("We need more information before we can continue.")
                  }
                  onPress={() => {
                    router.push("/business");
                  }}
                />
              </AnimatedView>
            ) : null}
          </PluginUpgrade>
        )
      ) : (
        <InfoAlert icon={WifiOff} title={t("You're offline. You see the last saved data.")} />
      )}
    </View>
  );
  const sheets = (
    <>
      <PaymentSheet />
      <Announcements
        abroad={abroad}
        promoted={!!card && card.status !== "FROZEN"}
        onPromoPress={() => {
          router.push("/next-purchases");
        }}
      />
      <VisaSignatureModal
        open={visaSignatureModalOpen}
        onClose={() => {
          setVisaSignatureModalOpen(false);
        }}
      />
    </>
  );
  if (desktop) {
    return (
      <Page ref={scrollRef}>
        {notice}
        <View className="mb-10 flex-row flex-wrap items-end justify-between gap-y-5">
          <Balance averageRate={averageRate} pending={isPending || deposits.isPending} total={totalBalanceUSD} />
          <HomeActions deployed={!!bytecode} funded={funded} />
        </View>
        <Split
          aside={
            <>
              <View className="px-5">
                <CardPreview
                  frozen={!card || card.status === "FROZEN"}
                  onPress={() => {
                    router.push("/card");
                  }}
                />
              </View>
              <View className="mt-3 empty:hidden">
                {card && <NextPurchasesRow />}
                {due && <InstallmentRow named debt={due} onPress={openDebt} />}
              </View>
              <View className="mt-9">
                <Money assets={allAssets} pending={isPending} />
              </View>
            </>
          }
        >
          <View className="gap-9">
            {onboarding && <GettingStarted funded={!!bytecode || funded} kyc={kycStatus} />}
            {(!onboarding || !!activity?.length) && (
              <LatestActivity columns="home" activity={activity} loading={activityPending} />
            )}
          </View>
        </Split>
        <View className="mt-12 px-5">
          <HomeDisclaimer />
        </View>
        {sheets}
        <TimeToFullDisplay ready={!!markets && !!activity} />
      </Page>
    );
  }
  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
        >
          <ProfileHeader />
          {notice}
          <View className="gap-8 pb-8">
            <AnimatedView layout={LinearTransition} className="gap-1.5">
              <Balance averageRate={averageRate} pending={isPending || deposits.isPending} total={totalBalanceUSD} />
              <HomeActions deployed={!!bytecode} funded={funded} />
            </AnimatedView>
            {onboarding && <GettingStarted funded={!!bytecode || funded} kyc={kycStatus} />}
            {(!!card || !!due) && (
              <View>
                {card && <NextPurchasesRow />}
                {due && <InstallmentRow named debt={due} onPress={openDebt} />}
              </View>
            )}
            {card?.productId === PLATINUM_PRODUCT_ID && (
              <View className="px-5">
                <VisaSignatureBanner
                  onPress={() => {
                    setVisaSignatureModalOpen(true);
                  }}
                />
              </View>
            )}
            <Money assets={allAssets} pending={isPending} />
            {(!onboarding || !!activity?.length) && <LatestActivity activity={activity} loading={activityPending} />}
            <View className="px-5">
              <HomeDisclaimer />
            </View>
          </View>
          {sheets}
        </ScrollView>
        <TimeToFullDisplay ready={!!markets && !!activity} />
      </View>
    </SafeView>
  );
}

function Announcements({
  abroad,
  promoted,
  onPromoPress,
}: {
  abroad?: string;
  onPromoPress: () => void;
  promoted: boolean;
}) {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
      };
    }, []),
  );
  const { data: promoSeen } = useQuery<boolean>({ queryKey: ["settings", "promo-seen", PROMO.id] });
  const promoSheetOpen = isPromoActive() && !promoSeen && promoted && focused;
  const { data: localCurrencySeen } = useQuery<boolean>({
    queryKey: ["settings", "local-currency", abroad],
    enabled: !!abroad,
  });
  const localCurrencyOpen = !!abroad && localCurrencySeen === false && focused && !promoSheetOpen;
  return (
    <>
      <LocalCurrencySheet
        open={localCurrencyOpen}
        onClose={() => queryClient.setQueryData(["settings", "local-currency", abroad], true)}
      />
      <PromoSheet
        open={promoSheetOpen}
        onClose={() => queryClient.setQueryData(["settings", "promo-seen", PROMO.id], true)}
        onActionPress={onPromoPress}
      />
      <ArrivalSheet focused={focused && !promoSheetOpen && !localCurrencyOpen} />
    </>
  );
}

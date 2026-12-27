import React, { use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useFocusEffect, useRouter } from "expo-router";

import { TimeToFullDisplay } from "@sentry/react-native";
import { useQuery } from "@tanstack/react-query";
import { useBytecode } from "wagmi";

import chain, { alchemyChains, marketUSDCAddress } from "@exactly/common/generated/chain";
import { PLATINUM_PRODUCT_ID } from "@exactly/common/panda";
import { borrowLimit, healthFactor, WAD, withdrawLimit } from "@exactly/lib";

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
import { CalendarCheck } from "../../generated/icons/CalendarCheck";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { CreditCard } from "../../generated/icons/CreditCard";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployedOptions";
import formatDate from "../../utils/formatDate";
import { balancesOptions, restrictedCountries } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/networkOptions";
import { isPromoActive, PROMO } from "../../utils/promo";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { check } from "../../utils/update";
import useAccount from "../../utils/useAccount";
import useBeginKYC from "../../utils/useBeginKYC";
import useBusiness from "../../utils/useBusiness";
import useCardLimit from "../../utils/useCardLimit";
import useDebts from "../../utils/useDebts";
import useDeployments from "../../utils/useDeployments";
import useDeposits from "../../utils/useDeposits";
import useIsBusiness from "../../utils/useIsBusiness";
import useKYC from "../../utils/useKYC";
import useMarkets from "../../utils/useMarkets";
import usePendingOperations from "../../utils/usePendingOperations";
import usePortfolio from "../../utils/usePortfolio";
import useTabPress from "../../utils/useTabPress";
import BenefitsSection from "../benefits/BenefitsSection";
import Banner from "../business/Banner";
import TabBarContext from "../context/TabBarContext";
import PaymentSheet from "../pay/PaymentSheet";
import RolloverIntroSheet from "../pay/RolloverIntroSheet";
import AnimatedView from "../shared/AnimatedView";
import InfoAlert from "../shared/InfoAlert";
import LatestActivity from "../shared/LatestActivity";
import LiquidationAlert from "../shared/LiquidationAlert";
import PluginUpgrade from "../shared/PluginUpgrade";
import ProfileHeader from "../shared/ProfileHeader";
import ProposalBanner from "../shared/ProposalBanner";
import RefreshControl from "../shared/RefreshControl";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";
import { defaultSwap, type Swap } from "../swaps/Swaps";

import type { ActivityItem } from "../../utils/queryClient";
import type { CardDetails } from "../../utils/server";

const HEALTH_FACTOR_THRESHOLD = (WAD * 11n) / 10n;

export default function Home() {
  const business = useIsBusiness();
  const router = useRouter();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [visaSignatureModalOpen, setVisaSignatureModalOpen] = useState(false);
  const [rolloverIntro, setRolloverIntro] = useState<{ chainId: number; maturity: string }>();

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
      usdValue > 0 &&
      (type === "protocol" ||
        deployableChains.has(chainId) ||
        (!pendingChains.has(chainId) && !isUnsupported(chainId, deployedChains))),
  );

  const { data: activity, isPending: activityPending } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const {
    isProcessing,
    proposals: { refetch: refetchPendingProposals },
  } = usePendingOperations();
  const { markets } = useMarkets();
  const { approved: isKYCApproved, status: kycStatus, isFetched: isKYCFetched } = useKYC();
  const { mutate: beginKYC, isPending: beginning } = useBeginKYC();
  const { data: card } = useQuery<CardDetails>({
    queryKey: ["card", "details"],
    enabled: !!account && !!bytecode,
  });
  const { current, approved, requirement, refresh: refreshBusiness } = useBusiness();
  useFocusEffect(refreshBusiness);
  const {
    increase: increaseLimit,
    usage,
    pending: cardLimitPending,
    processing: cardLimitProcessing,
    period: cardLimitPeriod,
  } = useCardLimit(card);
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const stocksAvailable = !restrictedCountries.has(country ?? "");
  const [abroad] =
    activity?.flatMap((item) =>
      item.type === "panda" && item.markup && item.usdAmount > 0 && item.status !== "declined" && item.merchant.country
        ? [item.merchant.country]
        : [],
    ) ?? [];
  function openStocks() {
    queryClient.setQueryData<Swap>(["swap"], { ...defaultSwap, tokenModalOpen: true });
    router.push({ pathname: "/swaps", params: { filter: "stocks" } });
  }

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

  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <ProposalBanner />
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
        >
          <ProfileHeader />
          <View className="gap-8 pb-8">
            <View className="gap-3 px-4 empty:hidden">
              {due?.overdue && (
                <InfoAlert
                  variant="error"
                  title={t("You have an overdue payment. Pay now to avoid additional interest.")}
                  actionText={t("Pay now")}
                  onPress={() => {
                    router.setParams({ maturity: String(due.maturity), chainId: String(due.chainId) });
                  }}
                />
              )}
              {markets && healthFactor(markets) < HEALTH_FACTOR_THRESHOLD && <LiquidationAlert />}
              {usage >= 0.9 && !cardLimitPending && !cardLimitProcessing && (
                <InfoAlert
                  variant="warning"
                  title={cardLimitPeriod.warning}
                  actionText={t("Increase spending limit")}
                  onPress={increaseLimit}
                />
              )}
              <PluginUpgrade />
              {current && (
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
              )}
              {!business && isKYCApproved && !!bytecode && card === null && (
                <InfoAlert
                  title={t("Your Exa Card is ready. Activate it to make your first purchase.")}
                  actionText={t("Activate Exa Card")}
                  onPress={() => {
                    router.push({ pathname: "/card", params: { activate: "true" } });
                  }}
                />
              )}
              {deposits.failed.length > 0 && <DepositsAlert failed={deposits.failed} />}
            </View>
            <AnimatedView layout={LinearTransition} className="gap-6">
              <Balance averageRate={averageRate} pending={isPending || deposits.isPending} total={totalBalanceUSD} />
              <HomeActions deployed={!!bytecode} funded={funded} />
            </AnimatedView>
            {!business && isKYCFetched && (!isKYCApproved || !bytecode) && (
              <View className="px-4">
                <GettingStarted beginKYC={beginKYC} beginning={beginning} isDeployed={!!bytecode} kyc={kycStatus} />
              </View>
            )}
            {(!!card || !!due) && (
              <View>
                {card && (
                  <Row
                    icon={CreditCard}
                    title={t("Next purchases")}
                    sensitive
                    subtitle={
                      markets
                        ? t("Up to {{amount}}", {
                            amount: `$${(
                              Number(
                                card.mode > 0
                                  ? borrowLimit(markets, marketUSDCAddress)
                                  : withdrawLimit(markets, marketUSDCAddress),
                              ) / 1e6
                            ).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                          })
                        : undefined
                    }
                    trailing={
                      <View className="flex-row items-center gap-2">
                        <Text subHeadline>
                          {card.status === "FROZEN"
                            ? t("Card frozen")
                            : card.mode > 0
                              ? t("In {{count}} installments", { count: card.mode })
                              : t("Pay now")}
                        </Text>
                        <ChevronRight size={18} className="text-subtle" />
                      </View>
                    }
                    onPress={() => {
                      router.push(card.status === "FROZEN" ? "/card" : "/next-purchases");
                    }}
                  />
                )}
                {due && !due.overdue && (
                  <Row
                    icon={CalendarCheck}
                    title={t("Due {{date}}", {
                      date: formatDate(Number(due.maturity) * 1000, language, {
                        month: "long",
                        day: "numeric",
                      }),
                    })}
                    sensitive
                    value={`$${(Number(due.previewValue) / 10 ** due.decimals).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    onPress={() => {
                      router.push("/pay-mode");
                    }}
                  />
                )}
              </View>
            )}
            {card?.productId === PLATINUM_PRODUCT_ID && (
              <View className="px-4">
                <VisaSignatureBanner
                  onPress={() => {
                    setVisaSignatureModalOpen(true);
                  }}
                />
              </View>
            )}
            <Money assets={allAssets} pending={isPending} />
            <LatestActivity activity={activity} loading={activityPending} />
            {isKYCFetched && (
              <BenefitsSection
                onExaPress={() => {
                  router.push(card && card.status !== "FROZEN" ? "/next-purchases" : "/card");
                }}
                onStocksPress={stocksAvailable ? openStocks : undefined}
              />
            )}
            <View className="px-4">
              <HomeDisclaimer />
            </View>
          </View>
          <PaymentSheet onRolloverIntro={setRolloverIntro} />
          <RolloverIntroSheet payment={rolloverIntro} onClose={() => setRolloverIntro(undefined)} />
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

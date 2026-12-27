import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import chain, { alchemyChains } from "@exactly/common/generated/chain";

import formatDate from "../../utils/formatDate";
import reportError from "../../utils/reportError";
import usd from "../../utils/usd";
import useDebts from "../../utils/useDebts";
import useNetwork from "../../utils/useNetwork";
import usePendingOperations from "../../utils/usePendingOperations";
import useRolloverCheck from "../../utils/useRolloverCheck";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import Text from "../shared/Text";

export default function PaymentSheet({
  onRolloverIntro,
}: {
  onRolloverIntro?: (payment: { chainId: number; maturity: string }) => void;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const parameters = useLocalSearchParams();
  const maturity = Array.isArray(parameters.maturity) ? parameters.maturity[0] : parameters.maturity;
  const chainId = useNetwork();
  const [shown, setShown] = useState({ chainId, maturity });
  if (maturity && (maturity !== shown.maturity || chainId !== shown.chainId)) setShown({ chainId, maturity });
  const { checking, check, cancel } = useRolloverCheck(shown.chainId);
  const { data: introduced } = useQuery<boolean>({ queryKey: ["settings", "rollover-intro-shown"] });
  const { isProcessing } = usePendingOperations();
  const { debts, penalty } = useDebts();
  const debt = debts.find((item) => item.chainId === shown.chainId && String(item.maturity) === shown.maturity);

  useEffect(() => cancel, [cancel, shown]);

  const close = useCallback(() => {
    cancel();
    router.setParams({ ...parameters, maturity: undefined, chainId: undefined });
  }, [cancel, parameters, router]);

  const date = shown.maturity
    ? formatDate(Number(shown.maturity) * 1000, language, { month: "long", day: "numeric" })
    : "";
  const params = { maturity: shown.maturity, chainId: String(shown.chainId) };
  const owed = debt ? Number(debt.position) / 10 ** debt.decimals : 0;
  const total = debt ? Number(debt.previewValue) / 10 ** debt.decimals : 0;
  const processing = !!debt && isProcessing(debt.maturity, debt.chainId);
  const difference = Math.abs(owed - total);
  return (
    <InfoSheet open={!!maturity} onClose={close} title={t("Installment due {{date}}", { date })}>
      {debt ? (
        <>
          <View>
            <Term label={t("Installment")} sensitive value={usd(owed, language)} />
            {difference >= 0.005 && (
              <Term
                label={debt.overdue ? t("Late payment fee") : t("Discount for paying early")}
                sensitive
                value={`${debt.overdue ? "+" : "−"} ${usd(difference, language)}`}
              />
            )}
            <Term emphasized label={t("You pay today")} sensitive value={usd(total, language)} />
            {debt.chainId === chain.id ? (
              <Term
                label={t("Statement")}
                value={t("View")}
                onPress={() => {
                  close();
                  router.navigate({ pathname: "/statement", params: { maturity: shown.maturity } });
                }}
              />
            ) : (
              <Term label={t("Network")} value={alchemyChains.get(debt.chainId)?.name ?? ""} />
            )}
          </View>
          <Text footnote className={debt.overdue ? "text-danger" : "text-muted"}>
            {processing
              ? t("Your payment is on its way. You don't need to do anything.")
              : debt.overdue
                ? t("It's overdue. {{rate}} is added every day until you pay.", {
                    rate: penalty.toLocaleString(language, { style: "percent", maximumFractionDigits: 2 }),
                  })
                : t("If you don't pay before {{date}}, {{rate}} is added per day.", {
                    date,
                    rate: penalty.toLocaleString(language, { style: "percent", maximumFractionDigits: 2 }),
                  })}
          </Text>
          {!processing && (
            <View className="gap-2 pt-1">
              <Button
                onPress={() => {
                  close();
                  router.navigate({ pathname: "/pay", params });
                }}
              >
                <Button.Label>{t("Pay {{amount}}", { amount: usd(total, language) })}</Button.Label>
              </Button>
              <Button
                variant="secondary"
                onPress={() => {
                  close();
                  router.navigate({ pathname: "/pay", params: { ...params, partial: "true" } });
                }}
              >
                <Button.Label>{t("Pay a part")}</Button.Label>
              </Button>
              <Button
                variant="secondary"
                loading={checking}
                onPress={() => {
                  if (!introduced && onRolloverIntro && shown.maturity) {
                    close();
                    onRolloverIntro({ chainId: shown.chainId, maturity: shown.maturity });
                    return;
                  }
                  check()
                    .then((ok) => {
                      if (!ok) return;
                      close();
                      router.navigate({ pathname: "/roll-debt", params });
                    })
                    .catch(reportError);
                }}
              >
                <Button.Label>{t("Move to the next date")}</Button.Label>
              </Button>
            </View>
          )}
        </>
      ) : (
        <Text subHeadline className="text-muted">
          {t("This payment is no longer available")}
        </Text>
      )}
    </InfoSheet>
  );
}

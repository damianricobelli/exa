import React, { useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { View } from "react-native";

import Breakdown from "./Breakdown";
import StatementActions from "./StatementActions";
import { Check } from "../../generated/icons/Check";
import { FileText } from "../../generated/icons/FileText";
import { Headset } from "../../generated/icons/Headset";
import { present } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import statement from "../../utils/statement";
import useStatement from "../../utils/useStatement";
import IconButton from "../shared/IconButton";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Separator from "../shared/Separator";
import Text from "../shared/Text";

export default function HistorySheet({ maturity, onClose }: { maturity: number | undefined; onClose: () => void }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [displayMaturity, setDisplayMaturity] = useState(maturity);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  if (maturity !== undefined && maturity !== displayMaturity) {
    setDisplayMaturity(maturity);
    setBreakdownOpen(false);
  }
  const { data } = useStatement(displayMaturity);
  const { payments, due } = useMemo(() => statement(data ?? []), [data]);

  const close = () => {
    setBreakdownOpen(false);
    onClose();
  };

  const day = (value: number | string) =>
    new Date(typeof value === "number" ? value * 1000 : value).toLocaleDateString(language, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  const time = (value: string) => new Date(value).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
  const paidAt = due < 0.005 ? payments.at(-1)?.timestamp : undefined;
  const paid = paidAt && `${day(paidAt)} - ${time(paidAt)}`;

  return (
    <ModalSheet open={maturity !== undefined} onClose={close}>
      <SafeView className="pt-0 bg-background">
        {displayMaturity !== undefined && breakdownOpen ? (
          <View className="px-6 pt-6">
            <Breakdown
              maturity={displayMaturity}
              onBack={() => {
                setBreakdownOpen(false);
              }}
              onClose={close}
            />
          </View>
        ) : (
          <View>
            <View className="flex-row gap-4 items-center px-6 pt-8 pb-5">
              <View className="items-center justify-center size-12 rounded-xl bg-surface-secondary">
                {paidAt ? <Check size={32} className="text-success" /> : <FileText size={32} className="text-muted" />}
              </View>
              <View className="flex-1 gap-3">
                {displayMaturity !== undefined && (
                  <Text body className="text-muted">
                    <Trans
                      i18nKey="Due <date>{{date}}</date>"
                      values={{ date: day(displayMaturity) }}
                      components={{ date: <Text body emphasized /> }}
                    />
                  </Text>
                )}
                {paid && (
                  <Text caption className="text-muted">
                    {t("Paid on {{date}}", { date: paid })}
                  </Text>
                )}
              </View>
              <IconButton
                icon={Headset}
                aria-label={t("Support")}
                className="text-link"
                onPress={() => {
                  present().catch(reportError);
                }}
              />
            </View>
            <Separator className="border-border" />
            {displayMaturity !== undefined && (
              <View className="px-2">
                <StatementActions
                  maturity={displayMaturity}
                  onBreakdown={() => {
                    setBreakdownOpen(true);
                  }}
                  onClose={close}
                />
              </View>
            )}
          </View>
        )}
      </SafeView>
    </ModalSheet>
  );
}

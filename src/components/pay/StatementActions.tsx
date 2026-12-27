import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import { FileText } from "../../generated/icons/FileText";
import { List } from "../../generated/icons/List";
import Button from "../shared/StyledButton";
import Separator from "../shared/Separator";

export default function StatementActions({
  maturity,
  onBreakdown,
  onClose,
}: {
  maturity: number;
  onBreakdown: () => void;
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View>
      <Action icon={List} label={t("Breakdown")} onPress={onBreakdown} />
      <Separator className="border-border mx-4" />
      <Action
        icon={FileText}
        label={t("View statement")}
        onPress={() => {
          onClose?.();
          router.navigate({ pathname: "/statement", params: { maturity: String(maturity) } });
        }}
      />
    </View>
  );
}

function Action({ icon: Icon, label, onPress }: { icon: typeof FileText; label: string; onPress: () => void }) {
  return (
    <Button variant="ghost" aria-label={label} onPress={onPress}>
      <Icon size={20} />
      <Button.Label className="font-normal text-foreground">{label}</Button.Label>
    </Button>
  );
}

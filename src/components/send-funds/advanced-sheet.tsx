import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Switch from "../shared/switch";
import Text from "../shared/text";

export default function AdvancedSheet({
  advanced,
  open,
  onChange,
  onClose,
}: {
  advanced: boolean;
  onChange: (enabled: boolean) => void;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Advanced mode")} onClose={onClose}>
      <View className="-mx-5">
        <Row
          role="switch"
          aria-checked={advanced}
          title={t("Send to any network")}
          trailing={<Switch checked={advanced} />}
          onPress={() => {
            onChange(!advanced);
          }}
        />
      </View>
      <Text subHeadline className="text-muted">
        {t(
          "Send any asset to any network, even ones you don't hold. We'll handle the swap or bridge and show the full cost before you confirm.",
        )}
      </Text>
    </InfoSheet>
  );
}

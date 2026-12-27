import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { View } from "react-native";

import { Info } from "../../generated/icons/Info";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function BridgeDisclaimer({ brief }: { brief?: boolean }) {
  const {
    i18n: { language },
  } = useTranslation();
  return (
    <View className={cn("flex-row items-center", brief ? "gap-4" : "gap-2")}>
      <View className="shrink-0">
        <Info size={16} className={brief ? "text-foreground" : "text-info"} />
      </View>
      <View className="flex-1 shrink">
        <Text className={brief ? "text-muted" : "text-subtle"} caption2>
          <Trans
            i18nKey={
              brief
                ? "Service provided by <provider>Bridge</provider>, subject to <terms>Terms and Conditions</terms>. Exa Labs SAS does not custody fiat funds."
                : "The deposit services are provided by <provider>Bridge</provider> and are subject to <terms>Terms and Conditions</terms>. Exa Labs SAS does not custody fiat funds."
            }
            components={{
              provider: (
                <Text
                  role="link"
                  className="text-link"
                  caption2
                  onPress={() => {
                    openBrowser("https://www.bridge.xyz/").catch(reportError);
                  }}
                />
              ),
              terms: (
                <Text
                  role="link"
                  className="text-link"
                  caption2
                  onPress={() => {
                    openBrowser(
                      `https://help.exactly.app/${language.split("-")[0] ?? "en"}/articles/13862897-bridge-terms-and-conditions`,
                    ).catch(reportError);
                  }}
                />
              ),
            }}
          />
        </Text>
      </View>
    </View>
  );
}

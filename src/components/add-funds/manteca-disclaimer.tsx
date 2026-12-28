import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { View } from "react-native";

import { Info } from "../../generated/icons/info";
import cn from "../../utils/cn";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import Text from "../shared/text";

export default function MantecaDisclaimer({ brief, offramp }: { brief?: boolean; offramp?: boolean }) {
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
                ? "Service provided by <provider>Manteca</provider> (Sixalime SAS), subject to <terms>Terms and Conditions</terms>. Exa Labs SAS does not custody fiat funds."
                : offramp
                  ? "The fiat withdrawal services are provided by <provider>Manteca</provider> (Sixalime SAS) and are subject to <terms>Terms and Conditions</terms>. Exa Labs SAS does not custody fiat funds."
                  : "The fiat deposit services are provided by <provider>Manteca</provider> (Sixalime SAS) and are subject to <terms>Terms and Conditions</terms>. Exa Labs SAS does not custody fiat funds."
            }
            components={{
              provider: (
                <Text
                  role="link"
                  className="text-link"
                  caption2
                  onPress={() => {
                    openBrowser("https://manteca.dev/").catch(reportError);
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
                      `https://help.exactly.app/${language.split("-")[0] ?? "en"}/articles/13616694-fiat-on-ramp-terms-and-conditions`,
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

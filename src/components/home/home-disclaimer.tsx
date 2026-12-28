import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { View } from "react-native";

import { presentCollection } from "../../utils/intercom";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import Legal from "../desktop/legal";
import Text from "../shared/text";

export default function HomeDisclaimer({ desktop = false }: { desktop?: boolean }) {
  const { t } = useTranslation();
  if (desktop) {
    return (
      <Legal
        links={[
          { label: t("Terms and conditions"), onPress: openTerms },
          { label: "Exactly Protocol", onPress: openProtocol },
          { label: "Exa App", onPress: openGuide },
        ]}
      >
        {t(
          "The Exa App is a self-custody smart wallet. All lending and credit features are decentralized and powered by Exactly Protocol.",
        )}
      </Legal>
    );
  }
  return (
    <View className="flex-row gap-4 items-start pt-2 flex-wrap">
      <Text caption2 className="text-subtle">
        <Trans
          i18nKey="The <app>Exa App</app> is a self-custody smart wallet. All lending and credit features are decentralized and powered by <protocol>Exactly Protocol</protocol>. <terms>Terms and conditions</terms>."
          components={{
            app: <DisclaimerLink onPress={openGuide} />,
            protocol: <DisclaimerLink onPress={openProtocol} />,
            terms: <DisclaimerLink onPress={openTerms} />,
          }}
        />
      </Text>
    </View>
  );
}

function DisclaimerLink({ onPress, children }: { children?: React.ReactNode; onPress: () => void }) {
  return (
    <Text role="link" className="text-subtle underline" caption2 onPress={onPress}>
      {children}
    </Text>
  );
}

function openGuide() {
  openBrowser("https://docs.exact.ly/exa-app/how-the-exa-app-works").catch(reportError);
}

function openProtocol() {
  openBrowser("https://exact.ly/").catch(reportError);
}

function openTerms() {
  presentCollection("10544608").catch(reportError);
}

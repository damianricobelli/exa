import React from "react";
import { Trans } from "react-i18next";
import { Keyboard } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import AnimatedView from "./animated-view";
import Text from "./text";
import { TriangleAlert } from "../../generated/icons/triangle-alert";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/report-error";

export default function MarketClosedBanner({ open }: { open: boolean }) {
  if (!open) return null;
  return (
    <AnimatedView
      entering={FadeIn}
      exiting={FadeOut}
      className="flex-row items-start gap-3 rounded-2xl bg-surface px-4 py-3.5"
    >
      <TriangleAlert size={20} className="shrink-0 text-warning" />
      <Text footnote className="flex-1 text-muted">
        <Trans
          i18nKey="The stock market is closed. This price is set by token trading and may not match the stock’s last close or its price when the market reopens.<learn> Learn more about tokenized stocks.</learn>"
          components={{
            learn: (
              <Text
                role="link"
                footnote
                className="text-link"
                onPress={() => {
                  Keyboard.dismiss();
                  presentArticle("17155255").catch(reportError);
                }}
              />
            ),
          }}
        />
      </Text>
    </AnimatedView>
  );
}

import React from "react";
import { Trans } from "react-i18next";
import { Keyboard } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import AnimatedView from "./AnimatedView";
import Text from "./Text";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";

export default function MarketClosedBanner({ open }: { open: boolean }) {
  if (!open) return null;
  return (
    <AnimatedView
      entering={FadeIn}
      exiting={FadeOut}
      className="flex-row gap-2 items-start bg-warning-soft rounded-xl px-4 py-2"
    >
      <TriangleAlert size={16} className="text-warning" y={1} style={{ flexShrink: 0 }} />
      <Text caption className="text-warning flex-1">
        <Trans
          i18nKey="The stock market is closed. This price is set by token trading and may not match the stock’s last close or its price when the market reopens.<learn> Learn more about tokenized stocks.</learn>"
          components={{
            learn: (
              <Text
                role="link"
                caption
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

import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Modal, ScrollView, View } from "react-native";

import ExaCard from "./exa-card/exa-card";
import { presentArticle } from "../../utils/intercom";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import useCover from "../../utils/use-cover";
import useDesktop from "../../utils/use-desktop";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function CardActivation({
  onAccept,
  onClose,
  open,
}: {
  onAccept: () => void;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const desktop = useDesktop();
  useCover(open);
  const content = (
    <>
      <View pointerEvents="none">
        <ExaCard disabled frozen={false} revealing={false} />
      </View>
      <Text footnote className="mt-5 text-muted">
        {t("It's a virtual Visa Signature, at no cost.")}
      </Text>
      <Text footnote className="mt-3 text-muted">
        <Trans
          i18nKey="By activating it you accept the <terms>terms and conditions</terms> of the Exa Card."
          components={{
            terms: (
              <Text
                footnote
                role="link"
                className="text-link"
                onPress={() => {
                  presentArticle("10707672").catch(reportError);
                }}
              />
            ),
          }}
        />
      </Text>
      <Text caption className="mt-6 text-subtle">
        <Trans
          i18nKey="The Exa Card is issued by Third National pursuant to a license from Visa. Any credit issued by <protocol>Exactly Protocol</protocol> subject to its separate terms and conditions. Third National is not a party to any agreement with <protocol>Exactly Protocol</protocol> and is not responsible for any funding or credit arrangement between user and <protocol>Exactly Protocol</protocol>."
          components={{
            protocol: (
              <Text
                caption
                role="link"
                className="text-subtle underline"
                onPress={() => {
                  openBrowser("https://exact.ly/").catch(reportError);
                }}
              />
            ),
          }}
        />
      </Text>
    </>
  );
  const accept = (
    <Button onPress={onAccept}>
      <Button.Label>{t("Accept and activate card")}</Button.Label>
    </Button>
  );
  if (desktop) {
    return (
      <InfoSheet open={open} title={t("Your card")} onClose={onClose}>
        <View>{content}</View>
        {accept}
      </InfoSheet>
    );
  }
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SafeView className="size-full bg-background pb-0">
        <Header title={t("Your card")} onBack={onClose} />
        <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-6" showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
        <Footer fade>{accept}</Footer>
      </SafeView>
    </Modal>
  );
}

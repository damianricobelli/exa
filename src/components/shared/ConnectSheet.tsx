import React from "react";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import ModalSheet, { ScrollView } from "./ModalSheet";
import SafeView from "./SafeView";
import Button from "./StyledButton";
import Text from "./Text";
import { Fingerprint } from "../../generated/icons/Fingerprint";
import { Wallet } from "../../generated/icons/Wallet";
import { isPasskeyEnabled } from "../../utils/useAuth";

import type { AuthMethod } from "../../utils/queryClient";

export default function ConnectSheet({
  open,
  onClose,
  title,
  description,
  webAuthnText,
  siweText,
}: {
  description: string;
  onClose: (method?: AuthMethod) => void;
  open: boolean;
  siweText: string;
  title: string;
  webAuthnText: string;
}) {
  const { data: isOwnerAvailable } = useQuery({ queryKey: ["is-owner-available"] });
  return (
    <ModalSheet
      open={open}
      onClose={() => {
        onClose();
      }}
    >
      <ScrollView>
        <SafeView className="bg-background px-6 web:pt-6">
          <View className="gap-10">
            <View className="gap-4">
              <Text className="text-left" title3>
                {title}
              </Text>
              <Text className="text-muted text-left" subHeadline>
                {description}
              </Text>
            </View>
            <View className="gap-4 items-stretch">
              {isPasskeyEnabled && (
                <Button
                  onPress={() => {
                    onClose("webauthn");
                  }}
                >
                  <Button.Label>{webAuthnText}</Button.Label>
                </Button>
              )}
              {isOwnerAvailable ? (
                <Button
                  variant="secondary"
                  onPress={() => {
                    onClose("siwe");
                  }}
                >
                  <Button.Label>{siweText}</Button.Label>
                </Button>
              ) : null}
            </View>
          </View>
        </SafeView>
      </ScrollView>
    </ModalSheet>
  );
}

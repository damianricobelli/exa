import React, { use, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import Input from "./input";
import { Search } from "../../generated/icons/search";
import { X } from "../../generated/icons/x";
import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";
import SheetContext from "../context/sheet-context";

export default function SearchInput({
  className,
  icon = true,
  onChangeText,
  trailing,
  value,
  ...properties
}: Omit<ComponentProps<typeof Input>, "onChangeText" | "value"> & {
  icon?: boolean;
  onChangeText: (value: string) => void;
  trailing?: React.ReactNode;
  value: string;
}) {
  const { t } = useTranslation();
  const sheet = use(SheetContext);
  const desktop = useDesktop();
  return (
    <View className={className}>
      <Input
        ref={sheet && desktop ? focus : undefined}
        role="searchbox"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect={false}
        className={cn(icon && "pl-11", (!!value || !!trailing) && "pr-14")}
        {...properties}
        value={value}
        onChangeText={onChangeText}
      />
      {icon && (
        <View className="absolute inset-y-0 left-4 justify-center" pointerEvents="none">
          <Search size={20} className="text-muted" />
        </View>
      )}
      {value ? (
        <Pressable
          role="button"
          aria-label={t("Clear search")}
          className="absolute inset-y-0 right-1 w-12 items-center justify-center rounded-2xl active:opacity-70"
          onPress={() => {
            onChangeText("");
          }}
        >
          <X size={20} />
        </Pressable>
      ) : (
        !!trailing && <View className="absolute inset-y-0 right-1 w-12 justify-center">{trailing}</View>
      )}
    </View>
  );
}

function focus(input: null | { focus: () => void }) {
  input?.focus();
}

import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type PressableProps } from "react-native";

import ChainLogo from "./ChainLogo";
import SelectSheet from "./SelectSheet";
import { ChevronDown } from "../../generated/icons/ChevronDown";

export default function NetworkFilter({
  chains,
  value,
  onOpenChange,
  icon,
  size = 18,
  ...properties
}: PressableProps & {
  chains: { disabled?: boolean; id: number; name: string }[];
  icon?: React.ReactNode;
  onOpenChange: (open: boolean) => void;
  size?: number;
  value?: number;
}) {
  const { t } = useTranslation();
  const selectable = chains.filter((item) => !item.disabled);
  const sole = selectable.length === 1 ? selectable[0] : undefined;
  return (
    <Pressable
      className="flex-row items-center gap-1 p-3 bg-background active:opacity-70"
      role="button"
      aria-label={t("Select network")}
      {...properties}
      onPress={() => {
        onOpenChange(true);
      }}
    >
      {icon ??
        (value === undefined && !sole ? (
          <Mosaic chains={selectable} size={size} />
        ) : (
          <ChainLogo chainId={value ?? sole?.id} size={size} />
        ))}
      <ChevronDown size={size + 2} className="text-foreground" />
    </Pressable>
  );
}

export function NetworkFilterSheet({
  chains,
  value,
  open,
  onChange,
  onOpenChange,
  all = true,
}: {
  all?: boolean;
  chains: { disabled?: boolean; id: number; name: string }[];
  onChange: (chainId: number | undefined) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  value?: number;
}) {
  const { t } = useTranslation();
  const selectable = chains.filter((item) => !item.disabled);
  const sole = selectable.length === 1 ? selectable[0] : undefined;
  return (
    <SelectSheet
      open={open}
      onClose={() => {
        onOpenChange(false);
      }}
      title={t("Select network")}
      value={String(value ?? sole?.id ?? "")}
      heightPercent={70}
      searchable
      options={[
        ...(all
          ? [
              {
                disabled: !!sole,
                icon: <Mosaic chains={selectable} size={24} />,
                label: t("All networks"),
                value: "",
              },
            ]
          : []),
        ...chains.map((item) => ({
          disabled: item.disabled,
          icon: <ChainLogo chainId={item.id} size={24} recycling />,
          label: item.name,
          value: String(item.id),
        })),
      ]}
      onChange={(selected) => {
        onChange(selected ? Number(selected) : undefined);
      }}
    />
  );
}

function Mosaic({ chains, size }: { chains: { id: number }[]; size: number }) {
  return (
    <View className="flex-row flex-wrap justify-center content-center gap-0.5" style={{ width: size, height: size }}>
      {chains.slice(0, 4).map((item) => (
        <ChainLogo key={item.id} chainId={item.id} size={size / 2 - 1} />
      ))}
    </View>
  );
}

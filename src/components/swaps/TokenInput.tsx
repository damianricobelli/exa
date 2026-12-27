import React, { useCallback, useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { InputAccessoryView, Keyboard, Platform, Pressable, View } from "react-native";

import { useForm } from "@tanstack/react-form";
import { nonEmpty, pipe, string } from "valibot";
import { formatUnits } from "viem";

import { WAD } from "@exactly/lib";

import cn from "../../utils/cn";
import parseAmount from "../../utils/parseAmount";
import precision, { trim } from "../../utils/precision";
import AmountInput from "../shared/AmountInput";
import AssetLogo from "../shared/AssetLogo";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";

import type { Token } from "@lifi/sdk";

export default function TokenInput({
  label,
  subLabel,
  token,
  amount,
  balance,
  disabled,
  isLoading = false,
  isActive,
  isDanger,
  max,
  onTokenSelect,
  onFocus,
  onChange,
  onUseMax,
  usdValue,
}: {
  amount: bigint;
  balance: bigint;
  disabled?: boolean;
  isActive: boolean;
  isDanger?: boolean;
  isLoading?: boolean;
  label: string;
  max?: boolean;
  onChange?: (amount: bigint) => void;
  onFocus?: () => void;
  onTokenSelect: () => void;
  onUseMax?: (amount: bigint) => void;
  subLabel?: string;
  token?: Token;
  usdValue?: number;
}) {
  const { Field, setFieldValue, getFieldValue } = useForm({
    defaultValues: { amountInput: token && amount > 0n ? formatUnits(amount, token.decimals) : "" },
  });
  const id = useId();
  const {
    t,
    i18n: { language },
  } = useTranslation();

  const valueUSD =
    usdValue ??
    (amount && token ? Number(formatUnits((amount * parseAmount(token.priceUSD, 18)) / WAD, token.decimals)) : 0);
  const balanceUSD =
    token && balance ? Number(formatUnits((balance * parseAmount(token.priceUSD, 18)) / WAD, token.decimals)) : 0;
  const significantDecimals = precision(token);
  const balanceAmount = token
    ? Number(formatUnits(balance, token.decimals)).toLocaleString(language, {
        maximumFractionDigits: significantDecimals,
      })
    : "0";
  const canUseMax = !!token && !!onUseMax;
  const loading = isLoading && !isActive;

  const handleAmountChange = useCallback(
    (value: string) => {
      setFieldValue("amountInput", value);
      if (!token) return;
      const inputAmount = parseAmount(value, token.decimals);
      onChange?.(inputAmount);
    },
    [setFieldValue, token, onChange],
  );

  const useMax = useCallback(() => {
    if (!token) return;
    setFieldValue("amountInput", formatUnits(trim(balance, token.decimals), token.decimals));
    onChange?.(balance);
    onUseMax?.(balance);
  }, [balance, onChange, onUseMax, setFieldValue, token]);

  useEffect(() => {
    if (!isActive && token) {
      const value = formatUnits(amount, token.decimals);
      setFieldValue(
        "amountInput",
        amount > 0n
          ? disabled
            ? trimDecimals(value, significantDecimals)
            : value
          : disabled
            ? ""
            : getFieldValue("amountInput"),
      );
    }
  }, [isActive, amount, token, disabled, significantDecimals, setFieldValue, getFieldValue]);

  const tokenKey = token && `${token.chainId}:${token.address.toLowerCase()}`;
  const tokenRef = useRef(tokenKey);
  useEffect(() => {
    if (tokenRef.current === tokenKey) return;
    tokenRef.current = tokenKey;
    setFieldValue("amountInput", isActive && token && amount > 0n ? formatUnits(amount, token.decimals) : "");
  }, [amount, isActive, setFieldValue, token, tokenKey]);

  return (
    <View
      className={cn(
        "border rounded-xl p-3 gap-1 bg-surface",
        isDanger ? "border-danger" : isActive ? "border-accent" : "border-border",
      )}
    >
      <View className="flex-row items-center justify-between">
        <View className="gap-0.5">
          <Text emphasized subHeadline>
            {label}
          </Text>
          {subLabel ? (
            <Text footnote className="text-muted">
              {subLabel}
            </Text>
          ) : null}
        </View>
        {canUseMax ? (
          <Pressable className="py-1 px-2 rounded-sm bg-accent-soft active:opacity-85" onPress={useMax}>
            <Text emphasized footnote className="text-accent-soft-foreground">
              {t("MAX")}
            </Text>
          </Pressable>
        ) : onUseMax ? (
          <Skeleton height={26} width={45} />
        ) : null}
      </View>
      <View className="gap-3">
        <View className="flex-row gap-3 items-center">
          <Pressable aria-label={t("Select token")} onPress={onTokenSelect} className="w-10 h-10" hitSlop={20}>
            {token ? (
              <AssetLogo
                symbol={token.symbol}
                uri={token.logoURI}
                chainId={token.chainId}
                width={40}
                height={40}
                network
              />
            ) : (
              <Skeleton radius="round" height={40} width={40} />
            )}
          </Pressable>
          <View className="flex-1">
            <Field name="amountInput" validators={{ onChange: pipe(string(), nonEmpty("empty")) }}>
              {({ state: { value } }) => (
                <View className="w-full">
                  <AmountInput
                    value={max && token ? formatUnits(trim(amount, token.decimals), token.decimals) : value}
                    decimals={token?.decimals ?? 18}
                    onChangeText={handleAmountChange}
                    onFocus={onFocus}
                    isDisabled={disabled}
                    className={cn(
                      "text-[28px] font-semibold tracking-[-0.2px] text-left border-0 h-11 flex-1 w-full",
                      !disabled && "cursor-pointer",
                      isDanger ? "text-danger" : isActive ? "text-foreground" : "text-subtle",
                      loading && "opacity-0",
                    )}
                    placeholder={token ? formatUnits(amount, token.decimals) : String(amount)}
                    enterKeyHint="done"
                    inputAccessoryViewID={id}
                    numberOfLines={1}
                    aria-hidden={loading}
                  />
                  {loading && (
                    <View className="absolute justify-center inset-0">
                      <Skeleton height={28} width="100%" />
                    </View>
                  )}
                  {Platform.OS === "ios" && !disabled && (
                    <InputAccessoryView nativeID={id}>
                      <View className="flex-row justify-end px-4 py-2 bg-background border-t border-border">
                        <TextButton callout hitSlop={8} onPress={() => Keyboard.dismiss()}>
                          {t("Done")}
                        </TextButton>
                      </View>
                    </InputAccessoryView>
                  )}
                </View>
              )}
            </Field>
            <View className="flex-row justify-between items-start">
              {loading ? (
                <View className="flex-1">
                  <Skeleton height={16} width={120} />
                </View>
              ) : (
                <Text callout className="text-subtle">
                  {`${valueUSD > 0 ? "≈" : ""}$${valueUSD.toLocaleString(language, {
                    style: "decimal",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </Text>
              )}
              {token ? (
                <View className="items-end gap-0.5">
                  <Text footnote className="text-muted" numberOfLines={1}>
                    {t("Balance: {{value}}", {
                      value: `$${balanceUSD.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    })}
                  </Text>
                  <Text caption className="text-subtle" numberOfLines={1}>
                    {`${balanceAmount} ${token.symbol}`}
                  </Text>
                </View>
              ) : (
                <View className="items-end gap-0.5">
                  <Skeleton height={18} width={100} />
                  <Skeleton height={17} width={60} />
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function trimDecimals(value: string, decimals: number) {
  const [whole, fraction = ""] = value.split(".");
  const trimmed = fraction.slice(0, decimals).replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : (whole ?? value);
}

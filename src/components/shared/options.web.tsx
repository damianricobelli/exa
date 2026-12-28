import React, { useRef, type ComponentProps } from "react";
import { View } from "react-native";

import { Menu } from "@heroui/react/menu";
import { MenuItem } from "@heroui/react/menu-item";
import { Popover } from "@heroui/react/popover";

import OptionsSheet from "./options-sheet";
import Text from "./text";
import { Check } from "../../generated/icons/check";
import cn from "../../utils/cn";
import trigger from "../../utils/trigger";
import useDesktop from "../../utils/use-desktop";

export default function Options({ items, note, onClose, open, title, value }: ComponentProps<typeof OptionsSheet>) {
  const anchorRef = useRef<Element | null>(null);
  const wasRef = useRef(false);
  if (open !== wasRef.current) {
    if (open) anchorRef.current = trigger();
    wasRef.current = open;
  }
  if (useDesktop()) {
    return (
      <Popover
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
      >
        <Popover.Content
          triggerRef={anchorRef}
          placement={value === undefined ? "bottom start" : "bottom end"}
          offset={6}
          containerPadding={12}
          className="sheet-scope flex w-max max-w-80 min-w-52 flex-col overflow-hidden rounded-2xl bg-background font-normal shadow-popover"
        >
          <Menu
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus -- menus take focus when they open
            aria-label={title}
            selectionMode={value === undefined ? "none" : "single"}
            selectedKeys={value === undefined ? undefined : [value]}
            disabledKeys={items.flatMap(({ disabled, key }) => (disabled ? [key] : []))}
            className="min-h-0 gap-0.5 overflow-y-auto overscroll-contain p-1.5"
            onAction={(key) => {
              onClose();
              items.find((item) => item.key === key)?.onPress();
            }}
          >
            {items.map(({ amount, danger, detail, icon: Icon, key, label, leading }) => (
              <MenuItem
                key={key}
                id={key}
                textValue={label}
                className="min-h-10 rounded-item px-2.5 data-[focus-visible=true]:bg-surface"
              >
                {leading ?? (Icon && <Icon size={18} className={danger ? "text-danger" : "text-muted"} />)}
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className={cn("web:desktop:text-[1rem]", danger && "text-danger")}>
                    {label}
                  </Text>
                  {!!detail && (
                    <Text caption className="text-muted">
                      {detail}
                    </Text>
                  )}
                </View>
                {amount === undefined ? (
                  value !== undefined && (
                    <View className="size-4.5">{key === value && <Check size={18} className="text-link" />}</View>
                  )
                ) : (
                  <Text sensitive className="web:desktop:text-[1rem] tabular-nums">
                    {amount}
                  </Text>
                )}
              </MenuItem>
            ))}
          </Menu>
          {!!note && (
            <Text caption className="border-t border-border px-4 py-3 text-muted">
              {note}
            </Text>
          )}
        </Popover.Content>
      </Popover>
    );
  }
  return <OptionsSheet items={items} note={note} open={open} title={title} value={value} onClose={onClose} />;
}

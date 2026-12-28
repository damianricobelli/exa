import React, { useEffect, useState } from "react";

import { Toast, toast } from "@heroui/react/toast";

import { Check } from "../../generated/icons/check";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { follow, register } from "../../utils/toast";

export default function Toaster() {
  const [bottom, setBottom] = useState(gap);
  useEffect(
    () =>
      register((label, { action, failed, icon: Icon = failed ? CircleAlert : Check }) => {
        setBottom(clearance());
        const id = toast(label, {
          indicator: <Icon size={18} className="text-background" />,
          timeout: action ? 5000 : failed ? 4000 : 2600,
          ...(action && {
            actionProps: {
              children: action.label,
              onPress: () => {
                toast.close(id);
                action.onPress();
              },
            },
          }),
        });
      }),
    [],
  );
  useEffect(
    () =>
      follow(() => {
        setBottom((current) => Math.max(current, clearance()));
      }),
    [],
  );
  return (
    <Toast.Provider
      placement="bottom"
      style={{ "--clearance": `${bottom}px` } as React.CSSProperties}
      className="bottom-(--clearance) desktop:bottom-7 [body:has(#update)_&]:desktop:bottom-22"
    >
      {({ toast: item }) => (
        <Toast
          toast={item}
          className="pointer-events-none mx-auto flex min-h-11 w-max max-w-[min(var(--toast-width),calc(100vw-2rem))] items-center gap-2 rounded-full bg-foreground px-4.5 py-2.5 shadow-none desktop:pointer-events-auto"
        >
          {item.content.indicator}
          <Toast.Content>
            <Toast.Title className="text-footnote font-normal text-background">{item.content.title}</Toast.Title>
          </Toast.Content>
          {item.content.actionProps && (
            <Toast.ActionButton
              {...item.content.actionProps}
              className="pointer-events-auto h-auto min-h-0 bg-transparent p-0 px-1.5 text-footnote font-semibold text-toast-action"
            />
          )}
        </Toast>
      )}
    </Toast.Provider>
  );
}

const gap = 112;

function clearance() {
  let bottom = gap;
  for (const bar of Object.values(document.querySelectorAll<HTMLElement>(".page-footer, .page-keypad"))) {
    if (!bar.checkVisibility()) continue;
    const { top } = bar.getBoundingClientRect();
    if (top > 0 && top < window.innerHeight) bottom = Math.max(bottom, window.innerHeight - top + 8);
  }
  return bottom;
}

import React, { useEffect } from "react";
import { Dimensions } from "react-native";

import { Toast, useToast } from "heroui-native/toast";

import { Check } from "../../generated/icons/check";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { BOTTOM, clear, register } from "../../utils/toast";

export default function Toaster() {
  const { toast } = useToast();
  useEffect(
    () =>
      register((label, { action, failed, icon: Icon = failed ? CircleAlert : Check }) => {
        toast.hide("all");
        clear((top) => {
          const lift = Math.max(0, Dimensions.get("window").height - top - BOTTOM);
          toast.show({
            duration: action ? 5000 : failed ? 4000 : 2600,
            component: (properties) => (
              <Toast
                {...properties}
                placement="bottom"
                style={{ marginBottom: lift }}
                className="min-h-11 flex-row items-center gap-2 self-center rounded-full border-0 bg-foreground px-4.5 py-2.5"
              >
                <Icon size={18} className="text-background" />
                <Toast.Title className="shrink text-footnote font-normal text-background">{label}</Toast.Title>
                {action && (
                  <Toast.Action
                    className="bg-transparent px-1.5"
                    onPress={() => {
                      properties.hide(properties.id);
                      action.onPress();
                    }}
                  >
                    <Toast.Title className="text-footnote font-semibold text-toast-action">{action.label}</Toast.Title>
                  </Toast.Action>
                )}
              </Toast>
            ),
          });
        });
      }),
    [toast],
  );
  return null;
}

import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context"; // eslint-disable-line no-restricted-imports -- reads the display corners, not the insets

const arc = 1 - Math.SQRT1_2;

/** radius of the display's corners on android, or undefined where the platform draws its own */
export default function useCornerRadius() {
  const { left } = useSafeAreaInsets();
  const adapted = useSafeAreaInsets({ cornerAdaptation: "horizontal" });
  if (Platform.OS !== "android" || left > 0 || adapted.left === 0) return;
  return Math.round(adapted.left / arc);
}

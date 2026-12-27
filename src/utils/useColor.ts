import { useCSSVariable } from "uniwind";

export default function useColor(name: string) {
  return String(useCSSVariable(`--${name}`));
}

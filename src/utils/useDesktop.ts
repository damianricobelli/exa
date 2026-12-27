export default function useDesktop(_width: Breakpoint = "desktop") {
  return false;
}

export type Breakpoint = "desktop" | "split" | "wide";

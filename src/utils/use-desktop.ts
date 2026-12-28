// eslint-disable-next-line @eslint-react/no-unnecessary-use-prefix -- a hook on web
export default function useDesktop(_width: Breakpoint = "desktop") {
  return false;
}

export type Breakpoint = "desktop" | "split" | "wide";

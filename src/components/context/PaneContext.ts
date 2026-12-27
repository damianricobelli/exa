import { createContext } from "react";

const PaneContext = createContext<"form" | "inner" | "page" | "pane" | "section">("page");
export default PaneContext;

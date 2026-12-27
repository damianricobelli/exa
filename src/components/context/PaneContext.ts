import { createContext } from "react";

const PaneContext = createContext<"inner" | "page" | "pane" | "section">("page");
export default PaneContext;

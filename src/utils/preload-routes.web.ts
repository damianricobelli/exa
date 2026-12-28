import { ctx } from "expo-router/_ctx";

import reportError from "./report-error";

export default function preloadRoutes() {
  const routes = ctx
    .keys()
    .filter((key) => key.startsWith("./(main)/"))
    .sort((a, b) => a.split("/").length - b.split("/").length);
  function load() {
    const route = routes.shift();
    if (!route) return;
    Promise.resolve(ctx(route)).then(next).catch(reportError);
  }
  function next() {
    if (typeof requestIdleCallback === "function") requestIdleCallback(load, { timeout: 1000 });
    else setTimeout(load, 50);
  }
  next();
}

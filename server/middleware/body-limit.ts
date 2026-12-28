import { bodyLimit } from "hono/body-limit";

export const MAX_BODY_SIZE = 8 * 1024 * 1024;

export default bodyLimit({ maxSize: MAX_BODY_SIZE, onError: (c) => c.json({ code: "payload too large" }, 413) });

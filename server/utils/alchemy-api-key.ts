import { env } from "node:process";

import sharedKey from "@exactly/common/alchemy-api-key";

export default env.ALCHEMY_API_KEY || sharedKey; // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing -- ignore empty string

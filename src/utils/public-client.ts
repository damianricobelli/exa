import { alchemy, createAlchemyPublicRpcClient } from "@account-kit/infra";

import alchemyAPIKey from "@exactly/common/alchemy-api-key";
import chain from "@exactly/common/generated/chain";
import multicall3 from "@exactly/common/multicall3";

export default createAlchemyPublicRpcClient({
  chain,
  transport: multicall3(alchemy({ apiKey: alchemyAPIKey })),
});

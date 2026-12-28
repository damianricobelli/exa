import { mainnet, type Chain } from "viem/chains";

import { alchemyChains } from "@exactly/common/generated/chain";

import { alchemyClient } from "./public-client";

export default alchemyClient(alchemyChains.get(mainnet.id) as Chain);

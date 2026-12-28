import "./utils/clock";
import "./utils/polyfill";
import "./utils/debug";
import "./utils/mount";

import "expo-router/entry";

import chain from "@exactly/common/generated/chain";

if (chain.id === 10) chain.name = `Optimism (${chain.name})`;

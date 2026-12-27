import "fast-text-encoding";

import type * as crypto from "@peculiar/webcrypto";
import type * as buffer from "buffer"; // eslint-disable-line unicorn/prefer-node-protocol -- polyfill module

/* eslint-disable @typescript-eslint/no-unnecessary-condition, no-extend-native */

global.Buffer ??= (require("buffer") as typeof buffer).Buffer; // eslint-disable-line unicorn/prefer-module, unicorn/prefer-node-protocol
if (process.env.EXPO_OS !== "web") global.crypto ??= new (require("@peculiar/webcrypto") as typeof crypto).Crypto(); // eslint-disable-line unicorn/prefer-module

if (!Array.prototype.toSorted) {
  Object.defineProperty(Array.prototype, "toSorted", {
    configurable: true,
    writable: true,
    value: function toSorted<T>(this: T[], compare?: (a: T, b: T) => number) {
      return [...this].sort(compare);
    },
  });
}

if (global.window) {
  // @ts-expect-error -- enough for mipd
  global.CustomEvent ??= class {}; // eslint-disable-line @typescript-eslint/no-extraneous-class
  global.window.addEventListener ??= () => undefined;
  global.window.removeEventListener ??= () => undefined;
  global.window.dispatchEvent ??= () => false;
}

/* eslint-enable @typescript-eslint/no-unnecessary-condition, no-extend-native */

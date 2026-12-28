import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const load = createRequire(createRequire(import.meta.resolve("../../package.json")).resolve("expo/package.json"));
const { parseSync, transformFromAstSync } = load("@babel/core") as {
  parseSync: (code: string, options: object) => object;
  transformFromAstSync: (ast: object, code: undefined, options: object) => { code: string };
};
const { treeShakeSerializer } = createRequire(load.resolve("@expo/metro-config"))(
  "./serializer/treeShakeSerializerPlugin",
) as { treeShakeSerializer: (entry: string, pre: [], graph: object, options: object) => Promise<unknown> };

describe("tree shaking", () => {
  it.each([
    ["calls that register", "export const mode = register();", true],
    ["bindings assigned later", "export let native; export function install() { native = globalThis.native; }", true],
  ])("keeps unused %s", async (_, code, sideEffects) => {
    await expect(shake(code, sideEffects)).resolves.toMatch(/\b(?:const mode = register\(\)|let native);/);
  });

  it.each([
    ["literals", "export const dropped = 1;", true],
    ["annotated calls", "export const dropped = /*#__PURE__*/ register();", true],
    ["calls in packages free of side effects", "export const dropped = register();", false],
  ])("drops unused %s", async (_, code, sideEffects) => {
    await expect(shake(code, sideEffects)).resolves.not.toContain("dropped");
  });
});

async function shake(code: string, sideEffects: boolean) {
  const library = node("/library.js", `${code} export const used = 1;`);
  library.inverseDependencies.add("/entry.js");
  const entry = node("/entry.js", 'import { used, install } from "./library"; used(install);');
  entry.dependencies.set("library", {
    absolutePath: "/library.js",
    data: { name: "./library", data: { exportNames: ["used", "install"], imports: 1 } },
  });
  await treeShakeSerializer(
    "/entry.js",
    [],
    { dependencies: new Map([entry, library].map((value) => [value.path, value])) },
    {
      serializerOptions: { usedExports: true },
      _test_getPackageJson: () => [{ sideEffects }, "/package.json"],
    },
  );
  return transformFromAstSync(library.output[0].data.ast, undefined, { babelrc: false, configFile: false }).code;
}

function node(path: string, code: string) {
  const ast = parseSync(code, { babelrc: false, configFile: false, sourceType: "module" });
  return {
    path,
    dependencies: new Map<string, object>(),
    inverseDependencies: new Set<string>(),
    output: [{ type: "js/module", data: { ast, code: "", hasCjsExports: false } }] as [
      { data: { ast: object; code: string; hasCjsExports: boolean }; type: string },
    ],
  };
}

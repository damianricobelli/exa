import { globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const source = path.join(root, "node_modules/lucide-static/icons");
const output = path.join(root, "src/generated/icons");

const icons = new Map(
  globSync("src/**/*.{ts,tsx}", { cwd: root, exclude: ["src/generated/**"] }).flatMap((file) =>
    [
      ...readFileSync(path.join(root, file), "utf8").matchAll(
        /import \{ (\w+)[^}]*\} from "[^"]*generated\/icons\/([\w-]+)"/g,
      ),
    ].map(([, name, icon]) => [icon, name]),
  ),
);

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const [file, name] of icons) {
  const svg = readFileSync(path.join(source, `${file}.svg`), "utf8");
  const nodes = [...svg.matchAll(/<(circle|ellipse|line|path|polygon|polyline|rect)\s([^>]*?)\/>/g)].map(
    ([, tag, attributes]) => [
      tag,
      Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value])),
    ],
  );
  if (nodes.length === 0) throw new Error(`empty icon ${file}`);
  writeFileSync(
    path.join(output, `${file}.ts`),
    `import icon from "../../components/shared/icon";\n\nexport const ${name} = icon(${JSON.stringify(nodes)});\n`,
  );
}

import { readFile, writeFile } from "node:fs/promises";

type Vocabulary = { icons: string[] };

const root = new URL("../", import.meta.url);
const vocabulary: Vocabulary = JSON.parse(await readFile(new URL("vocabulary.json", root), "utf8"));
const license = (
  await readFile(new URL("node_modules/lucide-static/LICENSE", root), "utf8")
).trim();
const attributes =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const icons = await Promise.all(
  vocabulary.icons.map(async (name) => {
    const source = await readFile(
      new URL(`node_modules/lucide-static/icons/${name}.svg`, root),
      "utf8",
    );
    const body = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(source)?.[1];
    if (!body) {
      throw new Error(`No <svg> in lucide-static icon ${name}`);
    }
    const shapes = body
      .split("\n")
      .map((line) => line.trim())
      .join("");
    return { name, shapes };
  }),
);

const encode = (svg: string) =>
  svg.replaceAll('"', "'").replace(/[%#<>{}]/g, (character) => encodeURIComponent(character));

const tokens = icons
  .map(
    ({ name, shapes }) =>
      `    --mb-icon-${name}: url("data:image/svg+xml,${encode(`<svg xmlns="http://www.w3.org/2000/svg" ${attributes.replace("currentColor", "black")}>${shapes}</svg>`)}");`,
  )
  .join("\n");
const selectors = icons
  .map(
    ({ name }) =>
      `  :where(.icon[data-icon="${name}"]) {\n    --icon: var(--mb-icon-${name});\n  }`,
  )
  .join("\n\n");

const css = `/*! Icons from Lucide (https://lucide.dev), lucide-static.
${license}
*/
@layer ui.reset, ui.tokens, ui.base, ui.components, ui.utils;

@layer ui.tokens {
  :where(:root) {
${tokens}
  }
}

@layer ui.components {
  :where(.icon) {
    display: inline-block;
    flex: none;
    inline-size: 1em;
    block-size: 1em;
    vertical-align: calc(0.5cap - 0.5em - 0.02em);
    background-color: currentColor;
    mask: var(--icon) no-repeat center / contain;
    forced-color-adjust: none;
  }

${selectors}
}
`;

const sprite = `<svg xmlns="http://www.w3.org/2000/svg"><metadata>Icons from Lucide (https://lucide.dev), lucide-static.
${license}</metadata>
${icons.map(({ name, shapes }) => `<symbol id="${name}" ${attributes}>${shapes}</symbol>`).join("\n")}
</svg>
`;

await writeFile(new URL("dist/icons.css", root), css);
await writeFile(new URL("dist/icons.svg", root), sprite);
console.log(`dist/icons.css and dist/icons.svg: ${icons.length} icons`);

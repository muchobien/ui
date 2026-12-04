import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const start = "<!-- sri:start -->";
const end = "<!-- sri:end -->";
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const base = `https://cdn.jsdelivr.net/npm/@muchobien/ui@${version}/dist`;

async function integrity(file: string) {
  const body = await readFile(`dist/${file}`);
  return `sha384-${createHash("sha384").update(body).digest("base64")}`;
}

const hashes = new Map<string, string>();
for (const file of ["ui.css", "icons.css", "ui.js"]) {
  hashes.set(`${base}/${file}`, await integrity(file));
}
const tags = [...hashes].map(([url, hash]) => {
  if (url.endsWith(".js")) {
    return `<script type="module" src="${url}" integrity="${hash}" crossorigin="anonymous"></script>`;
  }
  return `<link rel="stylesheet" href="${url}" integrity="${hash}" crossorigin="anonymous">`;
});
const block = [start, "", "```html", ...tags, "```", "", end].join("\n");

const readme = await readFile("README.md", "utf8");
const from = readme.indexOf(start);
const to = readme.indexOf(end);
if (from < 0 || to < 0) {
  throw new Error(`README.md needs ${start} and ${end}`);
}

if (process.argv.includes("--check")) {
  const current = readme.slice(from, to);
  const stale = [...hashes].filter(
    ([url, hash]) => !current.includes(`"${url}"`) || !current.includes(`"${hash}"`),
  );
  if (stale.length > 0) {
    console.error(`README.md's tags don't match dist/ for ${version}; run pnpm build && pnpm sri`);
    process.exit(1);
  }
  console.log(`README.md matches dist/ for ${version}`);
} else {
  await writeFile("README.md", readme.slice(0, from) + block + readme.slice(to + end.length));
  console.log(`README.md: tags for ${version}; run pnpm fmt`);
}

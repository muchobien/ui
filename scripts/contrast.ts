import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

type Check = { fg: string; bg: string[]; min: number };

const surfaces = ["bg", "surface", "overlay"];
const tones = ["accent", "success", "warning", "danger", "info"];
const colorTokens = [
  ...surfaces,
  "hover",
  "backdrop",
  "fg",
  "fg-muted",
  "on-fill",
  "border",
  "border-strong",
  "focus",
  ...tones.flatMap((tone) => [`${tone}-fg`, `${tone}-fill`, `${tone}-subtle`]),
];

const checks: Check[] = [];
for (const surface of surfaces) {
  for (const fg of ["fg", "fg-muted", ...tones.map((tone) => `${tone}-fg`)]) {
    checks.push({ fg, bg: [surface], min: 4.5 });
  }
  for (const fg of ["border-strong", "focus", "accent-fill"]) {
    checks.push({ fg, bg: [surface], min: 3 });
  }
  checks.push({ fg: "fg", bg: [surface, "hover"], min: 4.5 });
  checks.push({ fg: "fg-muted", bg: [surface, "hover"], min: 4.5 });
  for (const tone of tones) {
    checks.push({ fg: `${tone}-fg`, bg: [surface, `${tone}-subtle`], min: 4.5 });
    checks.push({ fg: "fg", bg: [surface, `${tone}-subtle`], min: 4.5 });
  }
}
for (const tone of tones) {
  checks.push({ fg: "on-fill", bg: [`${tone}-fill`], min: 4.5 });
}

const css = await readFile(new URL("../src/css/tokens.css", import.meta.url), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(
  `<!doctype html><style>${css}</style><div data-theme="light"></div><div data-theme="dark"></div>`,
);
const resolved = await page.evaluate((names) => {
  const result: Record<string, Record<string, string>> = {};
  for (const theme of ["light", "dark"]) {
    const host = document.querySelector(`[data-theme="${theme}"]`);
    const probe = document.createElement("span");
    host?.append(probe);
    result[theme] = {};
    for (const name of names) {
      probe.style.color = `color(from var(--mb-${name}) srgb r g b / alpha)`;
      result[theme][name] = getComputedStyle(probe).color;
    }
  }
  return result;
}, colorTokens);
await browser.close();

type Rgba = { channels: number[]; alpha: number };

const parse = (value: string) => {
  const match = /^color\(srgb ([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([-\d.e]+))?\)$/.exec(value);
  if (!match) {
    throw new Error(`Unexpected computed colour: ${value}`);
  }
  const rgba: Rgba = {
    channels: [Number(match[1]), Number(match[2]), Number(match[3])],
    alpha: match[4] === undefined ? 1 : Number(match[4]),
  };
  return rgba;
};

const composite = (layers: Rgba[]) =>
  layers.reduce(
    (below, layer) =>
      below.map(
        (channel, index) => layer.channels[index] * layer.alpha + channel * (1 - layer.alpha),
      ),
    [0, 0, 0],
  );

const luminance = (channels: number[]) => {
  const linear = channels.map((channel) => {
    const clamped = Math.min(1, Math.max(0, channel));
    return clamped <= 0.04045 ? clamped / 12.92 : ((clamped + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

let failures = 0;
for (const theme of ["light", "dark"]) {
  const colors = Object.fromEntries(
    Object.entries(resolved[theme]).map(([name, value]) => [name, parse(value)]),
  );
  for (const [name, color] of Object.entries(colors)) {
    if (color.channels.some((channel) => channel < -0.001 || channel > 1.001)) {
      failures += 1;
      console.log(`FAIL ${theme.padEnd(5)} --mb-${name} is outside sRGB: ${resolved[theme][name]}`);
    }
  }
  for (const check of checks) {
    const background = composite(check.bg.map((name) => colors[name]));
    const foreground = composite([{ channels: background, alpha: 1 }, colors[check.fg]]);
    const lighter = Math.max(luminance(foreground), luminance(background));
    const darker = Math.min(luminance(foreground), luminance(background));
    const ratio = (lighter + 0.05) / (darker + 0.05);
    const status = ratio >= check.min ? "ok  " : "FAIL";
    if (ratio < check.min) {
      failures += 1;
    }
    console.log(
      `${status} ${theme.padEnd(5)} ${ratio.toFixed(2).padStart(5)} >= ${check.min}  --mb-${check.fg} on ${check.bg.map((name) => `--mb-${name}`).join(" + ")}`,
    );
  }
}

console.log(`${checks.length * 2} pairs checked, ${failures} failures`);
if (failures > 0) {
  process.exitCode = 1;
}

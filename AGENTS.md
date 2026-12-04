# AGENTS.md

`@muchobien/ui` is a shared HTML/CSS foundation: one layered stylesheet (`ui.css`), its tokens on
their own (`tokens.css`), and an optional script of light-DOM custom elements (`ui.js`). Apps and
agent-built pages load it from npm or from jsDelivr.

## Layout

| Path                     | What it holds                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `src/css/index.css`      | Declares the layer order and imports one file per layer; builds to `ui.css`                        |
| `src/css/reset.css`      | `ui.reset`: element defaults the other layers build on                                             |
| `src/css/tokens.css`     | `ui.tokens`: the `--mb-*` custom properties; also published on its own                             |
| `src/css/base.css`       | `ui.base`: native elements styled without classes                                                  |
| `src/css/components.css` | `ui.components`: `data-*` variants and component classes                                           |
| `src/css/utils.css`      | `ui.utils`: layout classes and helpers                                                             |
| `src/js/ui.ts`           | Entry for `ui.js`: the custom elements                                                             |
| `tests/`                 | Playwright screenshot tests of the kitchen sink and their reference images in `tests/screenshots/` |
| `src/lint/`              | `ui-lint`, built to `dist/ui-lint.mjs` and published as the package's bin; tests and fixtures      |
| `vocabulary.json`        | The closed list of classes, `data-*` values, custom elements and icons; published                  |
| `scripts/icons.ts`       | Builds `dist/icons.css` and `dist/icons.svg` from the icons in `vocabulary.json`                   |
| `site/`                  | The docs site: `index.html`, `kitchen-sink.html` and `llms.txt`; `pnpm site` builds it to `_site/` |
| `cloudflare.config.ts`   | The Cloudflare Worker that serves `_site/` on `ui.muchobien.dev`                                   |
| `dist/`                  | Build output, published to npm; not committed                                                      |

## Commands

```zsh
mise install                  # node, pnpm, jactionlint, gh-actions-lock
pnpm install
pnpm check                    # format, lint and type checks (vp check)
pnpm fmt                      # format with vp fmt
pnpm build                    # writes dist/ui.css, tokens.css, ui.js, icons.css and icons.svg
pnpm test                     # vp test: ui-lint against the site pages and src/lint/fixtures
pnpm contrast                 # WCAG contrast and sRGB gamut of the colour tokens, both schemes
pnpm visual                   # after pnpm site: screenshot tests in the Playwright Docker image
pnpm visual --update-snapshots # rewrite the reference images after an intended visual change
pnpm site                     # builds the docs site to _site/; the Deploy workflow publishes it from main
pnpm sri                      # after pnpm build: writes the pinned jsDelivr tags and SRI hashes in README.md
mise run lint:actions         # after changing .github/workflows
mise run actions:lock         # after changing an action version; commit actions.lock
```

Run `pnpm check`, `pnpm build` and `pnpm test` before committing, `pnpm contrast` after changing colours, and `pnpm site && pnpm visual` after changing CSS, the elements or the kitchen sink. CI runs the same commands; the screenshot job runs in the same Docker image, so update reference images with `pnpm visual --update-snapshots`, never from a browser on macOS, and commit them with the change.

## Releases

1. Set `version` in `package.json`, then run `pnpm build`, `pnpm sri` and `pnpm fmt`, and commit.
2. Tag the commit `v<version>` and push the tag. The Release workflow checks the tag against
   `package.json` and the README's hashes against the build, then publishes to npm with trusted
   publishing, which adds provenance. No npm token is stored.

## Browser support

- Targets are the latest stable Chrome (desktop and Android) and the latest iOS Safari. No other
  browsers, and no older versions.
- A feature shipped in both stable releases is used directly, with no fallback or polyfill.
- A feature only in Chrome, or only in a Safari beta or Technology Preview, goes behind
  `@supports` (CSS) or a feature check (JS), and the page must work without it.
- Before writing CSS, HTML or client-side JS, search `modern-web-guidance` for the feature and
  check its support in both browsers' current releases. Don't rely on remembered support data.
- Set `build.target` and `build.cssTarget` in `vite.config.ts` to the current versions so the
  build doesn't lower nesting, `light-dark()` or other supported syntax.
- Playwright's WebKit, when it emulates a dark OS, resolves `light-dark()` to the dark value even
  under `color-scheme: light`; Safari itself doesn't. Check light overrides in Safari.

## Layers

- The order is `@layer ui.reset, ui.tokens, ui.base, ui.components, ui.utils`, declared once at the
  top of `src/css/index.css`. Every rule lives in the layer of its file; nothing in the library is
  unlayered.
- Consumers override the library with unlayered CSS. The only `!important` is the `[hidden]` rule in
  `ui.reset`, so a later layer setting `display` can't reveal hidden elements; add no others.
- Write selectors inside `:where()` in `ui.reset` and `ui.base` so they have no specificity.
- No rules on `*`: reset and style named elements.
- `ui.tokens` only declares custom properties and `color-scheme`. Other layers read tokens and never
  hard-code colours, radii, spacing or font sizes.
- Tokens are semantic and prefixed `--mb-`. There is no public raw colour scale.
- Colours are oklch and both schemes come from `light-dark()`. Translucent tints come from
  `color-mix(in oklab, <colour> N%, transparent)`; don't derive tints by changing oklch lightness,
  which can leave the sRGB gamut.
- A page pins a scheme with `<meta name="color-scheme" content="light|dark">`, and a subtree with
  `data-theme="light|dark"`. Both only set `color-scheme`; `:root` stays `light dark` by default.
- Font sizes are in `rem` or `em`, line heights unitless. Don't set a font size on `:root` or `html`.

## Markup vocabulary

- Native elements are styled without classes. Behaviour comes from the platform first: `<dialog>`,
  `popover`, `commandfor`, `<details>` and the customizable `<select>`.
- A popover anchors to the button that opens it (`popovertarget` or `commandfor`). Open one from
  script with `showPopover({ source: button })`; without a source it has no anchor.
- Hover styles go inside `@media (hover: hover)`. Motion that moves, scales or rotates goes inside
  `@media (prefers-reduced-motion: no-preference)`; there is no global reduced-motion reset.
- Variants are a closed set of `data-*` attributes (`data-variant`, `data-size`), plus a few
  component and layout classes. Each value and class is listed in `vocabulary.json`; adding one
  means adding it there, to the kitchen sink and to `llms.txt` in the same change.
- `ui-lint <file.html>` checks a page against `vocabulary.json`; the kitchen sink and the docs page must pass it.
- No Tailwind or utility-class soup in the library or in pages built with it.
- Icons are Lucide, limited to the list in `vocabulary.json`. `icons.css` draws
  `<span class="icon" data-icon="name">` with a CSS mask and works from any origin. `icons.svg` is a
  sprite for `<svg><use href="icons.svg#name">`, which browsers only load from the page's own origin,
  so only apps that serve it themselves can use it. Both files carry Lucide's licence; keep it.
- Custom elements use light DOM only, take string attributes, and are defined behind a
  `customElements.get` guard so the script can load twice. Their markup works before the script
  runs.

## Code

- Minimal diffs. Don't refactor nearby code, and don't add helpers with a single caller.
- No comments explaining what code does; rationale goes in the commit description.
- No nested ternaries, no single-letter variable names, braces on every conditional.

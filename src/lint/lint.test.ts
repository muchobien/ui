import { expect, test } from "vite-plus/test";
import { lint } from "./lint.ts";

test("the kitchen sink and the docs page pass", async () => {
  const report = await lint(["site/kitchen-sink.html", "site/index.html"]);
  expect(report.results.flatMap((result) => result.messages)).toEqual([]);
});

test("pages outside the vocabulary fail", async () => {
  const report = await lint(["src/lint/fixtures/invalid.html"]);
  const messages = report.results.flatMap((result) =>
    result.messages.map((message) => `${message.line}:${message.ruleId}: ${message.message}`),
  );
  expect(messages).toEqual([
    '6:muchobien/library-stylesheet: Stylesheet "https://cdn.tailwindcss.com/styles.css" isn\'t from @muchobien/ui; load ui.css, tokens.css or icons.css only',
    "8:muchobien/no-hardcoded-colour: Use --mb-* tokens instead of colours written by hand",
    '16:muchobien/vocabulary: Class "flex" isn\'t in the @muchobien/ui vocabulary',
    '16:muchobien/vocabulary: Class "gap-4" isn\'t in the @muchobien/ui vocabulary',
    '17:muchobien/vocabulary: data-variant="secondary" isn\'t in the @muchobien/ui vocabulary',
    "18:muchobien/vocabulary: data-size isn't used on <span>; it goes on button, input, select, textarea",
    '19:muchobien/vocabulary: data-icon="rocket" isn\'t in the @muchobien/ui vocabulary',
    "20:muchobien/no-hardcoded-colour: Use --mb-* tokens instead of colours written by hand",
    "22:no-unknown-elements: Unknown element <ui-tabz>",
  ]);
});

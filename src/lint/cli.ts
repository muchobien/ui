#!/usr/bin/env node
import { formatterFactory } from "html-validate";
import { lint } from "./lint.ts";

const files = process.argv.slice(2);
if (files.length === 0 || files.includes("--help")) {
  console.log(
    "Usage: ui-lint <file.html>...\n\nChecks HTML pages against @muchobien/ui: valid HTML, known ui-* elements, classes, data-* values and icons from vocabulary.json, no colours written by hand, and only the library's stylesheets.",
  );
  process.exit(files.length === 0 ? 1 : 0);
}
const report = await lint(files);
if (!report.valid) {
  console.log(formatterFactory("stylish")(report.results));
  process.exit(1);
}
console.log(`ui-lint: ${files.length} file${files.length === 1 ? "" : "s"} passed`);

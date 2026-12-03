import { defineConfig } from "vite-plus";

export default defineConfig({
  build: {
    target: ["chrome159", "safari27"],
    cssTarget: ["chrome159", "safari27"],
    outDir: "dist",
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        ui: "src/css/index.css",
        tokens: "src/css/tokens.css",
        "ui.js": "src/js/ui.ts",
      },
      output: {
        entryFileNames: "[name]",
        assetFileNames: "[name][extname]",
      },
    },
  },
  pack: {
    entry: { "ui-lint": "src/lint/cli.ts" },
    outDir: "dist",
    clean: false,
    platform: "node",
  },
  fmt: {
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    endOfLine: "lf",
  },
  lint: {
    plugins: ["typescript"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "typescript/no-deprecated": "error",
      "no-nested-ternary": "error",
      curly: ["error", "all"],
    },
    options: { typeAware: true, typeCheck: true },
  },
});

import { HtmlValidate, Rule, type HtmlElement } from "html-validate";
import vocabulary from "../../vocabulary.json" with { type: "json" };

const colourPattern =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![\w-])(?:white|black|red|green|blue|gr[ae]y|yellow|orange|purple|pink|brown)(?![\w-])/i;
const libraryStylesheet =
  /^(?:https:\/\/cdn\.jsdelivr\.net\/npm\/@muchobien\/ui(?:@[^/]+)?\/dist\/|https:\/\/ui\.muchobien\.dev\/(?:[^/]+\/)*|(?![a-z]+:|\/\/)\/?(?:[^/]+\/)*)(?:ui|tokens|icons)\.css$/;
const variantAttributes: Record<string, Record<string, string[] | string>> = vocabulary.attributes;

class Vocabulary extends Rule {
  setup() {
    this.on("dom:ready", (event) => {
      for (const element of event.document.querySelectorAll("*")) {
        this.#checkClasses(element);
        for (const [name, selectors] of Object.entries(variantAttributes)) {
          this.#checkAttribute(element, name, selectors);
        }
      }
    });
  }

  #checkClasses(element: HtmlElement) {
    const attribute = element.getAttribute("class");
    for (const name of element.classList) {
      if (!Object.hasOwn(vocabulary.classes, name)) {
        this.report({
          node: element,
          message: `Class "${name}" isn't in the @muchobien/ui vocabulary`,
          location: attribute?.valueLocation ?? element.location,
        });
      }
    }
  }

  #checkAttribute(
    element: HtmlElement,
    name: string,
    selectors: Record<string, string[] | string>,
  ) {
    const attribute = element.getAttribute(name);
    if (!attribute) {
      return;
    }
    const value = attribute.value?.toString() ?? "";
    const matching = Object.entries(selectors).filter(([selector]) => element.matches(selector));
    const allowed = matching.flatMap(([, values]) =>
      values === "icons" ? vocabulary.icons : values,
    );
    if (matching.length === 0) {
      this.report({
        node: element,
        message: `${name} isn't used on <${element.tagName}>; it goes on ${Object.keys(selectors).join(" or ")}`,
        location: attribute.keyLocation,
      });
    } else if (!allowed.includes(value)) {
      this.report({
        node: element,
        message: `${name}="${value}" isn't in the @muchobien/ui vocabulary`,
        location: attribute.valueLocation ?? attribute.keyLocation,
      });
    }
  }
}

class NoHardcodedColour extends Rule {
  setup() {
    this.on("dom:ready", (event) => {
      for (const element of event.document.querySelectorAll("[style], style")) {
        const attribute = element.getAttribute("style");
        const css = element.is("style")
          ? element.textContent
          : (attribute?.value?.toString() ?? "");
        if (colourPattern.test(css)) {
          this.report({
            node: element,
            message: "Use --mb-* tokens instead of colours written by hand",
            location: attribute?.valueLocation ?? element.location,
          });
        }
      }
    });
  }
}

class LibraryStylesheet extends Rule {
  setup() {
    this.on("dom:ready", (event) => {
      for (const element of event.document.querySelectorAll("link[rel]")) {
        const rel = element.getAttribute("rel")?.value?.toString() ?? "";
        if (!rel.toLowerCase().split(/\s+/).includes("stylesheet")) {
          continue;
        }
        const href = element.getAttribute("href");
        const url = href?.value?.toString() ?? "";
        if (!libraryStylesheet.test(url)) {
          this.report({
            node: element,
            message: `Stylesheet "${url}" isn't from @muchobien/ui; load ui.css, tokens.css or icons.css only`,
            location: href?.valueLocation ?? element.location,
          });
        }
      }
    });
  }
}

const elementMeta = {
  "ui-tabs": { flow: true },
  "ui-toast": {
    flow: true,
    attributes: { timeout: {}, label: {}, "label-dismiss": {} },
  },
  "ui-copy": {
    flow: true,
    phrasing: true,
    attributes: { for: {}, value: {}, "label-copied": {}, "label-failed": {} },
  },
  "ui-time": { flow: true, phrasing: true },
  "ui-table-sort": {
    flow: true,
    attributes: { "label-ascending": {}, "label-descending": {} },
  },
  "ui-theme": {
    flow: true,
    phrasing: true,
    attributes: { cookie: {}, "label-light": {}, "label-dark": {} },
  },
};

export async function lint(files: string[]) {
  const validator = new HtmlValidate({
    extends: ["html-validate:standard"],
    elements: ["html5", elementMeta],
    plugins: [
      {
        name: "muchobien",
        rules: {
          "muchobien/vocabulary": Vocabulary,
          "muchobien/no-hardcoded-colour": NoHardcodedColour,
          "muchobien/library-stylesheet": LibraryStylesheet,
        },
      },
    ],
    rules: {
      "no-unknown-elements": "error",
      "muchobien/vocabulary": "error",
      "muchobien/no-hardcoded-colour": "error",
      "muchobien/library-stylesheet": "error",
    },
  });
  return validator.validateMultipleFiles(files);
}

declare global {
  interface Element {
    ariaNotify?(announcement: string, options?: { priority?: "normal" | "high" }): void;
  }
}

const xIcon =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
let idCounter = 0;
let lastCopyMessage = "";

class UiTabs extends HTMLElement {
  constructor() {
    super();
    this.addEventListener("click", (event) => {
      const tab = this.#tabs().find((candidate) => candidate.contains(event.target as Node));
      if (tab) {
        this.#select(tab);
      }
    });
    this.addEventListener("keydown", (event) => {
      const tabs = this.#tabs();
      const current = tabs.indexOf(event.target as HTMLElement);
      if (current === -1) {
        return;
      }
      const step = this.matches(":dir(rtl)") ? -1 : 1;
      const targets: Record<string, number> = {
        ArrowRight: current + step,
        ArrowLeft: current - step,
        Home: 0,
        End: tabs.length - 1,
      };
      const next = targets[event.key];
      if (next === undefined) {
        return;
      }
      event.preventDefault();
      const tab = tabs[(next + tabs.length) % tabs.length];
      this.#select(tab);
      tab.focus();
    });
    this.addEventListener(
      "beforematch",
      (event) => {
        const index = this.#panels().indexOf(event.target as HTMLElement);
        if (index !== -1) {
          this.#select(this.#tabs()[index]);
        }
      },
      true,
    );
  }

  connectedCallback() {
    const tabs = this.#tabs();
    const panels = this.#panels();
    for (const [index, tab] of tabs.entries()) {
      tab.setAttribute("role", "tab");
      if (tab instanceof HTMLButtonElement) {
        tab.type = "button";
      }
      if (!tab.id) {
        idCounter += 1;
        tab.id = `ui-tab-${idCounter}`;
      }
      panels[index]?.setAttribute("aria-labelledby", tab.id);
    }
    const selected = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") ?? tabs[0];
    if (selected) {
      this.#select(selected);
    }
  }

  #tabs() {
    return [...this.querySelectorAll<HTMLElement>(':scope > [role="tablist"] > button')];
  }

  #panels() {
    return [...this.querySelectorAll<HTMLElement>(':scope > [role="tabpanel"]')];
  }

  #select(selected: HTMLElement) {
    const panels = this.#panels();
    for (const [index, tab] of this.#tabs().entries()) {
      const isSelected = tab === selected;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      const panel = panels[index];
      if (!panel) {
        continue;
      }
      if (isSelected) {
        panel.removeAttribute("hidden");
      } else {
        panel.setAttribute("hidden", "until-found");
      }
      const focusable = panel.querySelector("a[href], button, input, select, textarea, [tabindex]");
      if (isSelected && !focusable) {
        panel.tabIndex = 0;
      } else {
        panel.removeAttribute("tabindex");
      }
    }
  }
}

class UiToast extends HTMLElement {
  #internals = this.attachInternals();
  #returnFocus: HTMLElement | null = null;

  constructor() {
    super();
    this.#internals.role = "region";
    this.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button[data-dismiss]");
      const toast = [...this.children].find((child) => button && child.contains(button));
      if (toast instanceof HTMLElement) {
        this.dismiss(toast);
      }
    });
  }

  connectedCallback() {
    this.popover = "manual";
    this.#internals.ariaLabel = this.getAttribute("label") ?? "Notifications";
    for (const notice of this.querySelectorAll<HTMLElement>(":scope > .notice")) {
      const toast = document.createElement("div");
      notice.replaceWith(toast);
      toast.append(notice);
      this.#open(toast);
    }
  }

  show(message: string, variant = "") {
    const notice = document.createElement("div");
    notice.className = "notice";
    if (variant) {
      notice.dataset.variant = variant;
    }
    const text = document.createElement("p");
    text.textContent = message;
    notice.append(text);
    const toast = document.createElement("div");
    toast.append(notice);
    if (document.activeElement instanceof HTMLElement) {
      this.#returnFocus = document.activeElement;
    }
    this.append(toast);
    this.#open(toast);
    return toast;
  }

  dismiss(toast: HTMLElement) {
    if (toast.contains(document.activeElement)) {
      const sibling = toast.nextElementSibling ?? toast.previousElementSibling;
      const next = sibling?.querySelector<HTMLElement>("button[data-dismiss]") ?? this.#returnFocus;
      next?.focus();
    }
    toast.remove();
    if (!this.querySelector(":scope > div") && this.matches(":popover-open")) {
      this.hidePopover();
    }
  }

  #open(toast: HTMLElement) {
    const notice = toast.querySelector(".notice");
    if (!notice) {
      return;
    }
    const message = notice.textContent.trim();
    const close = document.createElement("button");
    close.type = "button";
    close.dataset.dismiss = "";
    close.dataset.variant = "ghost";
    close.dataset.size = "sm";
    close.ariaLabel = this.getAttribute("label-dismiss") ?? "Dismiss";
    close.innerHTML = xIcon;
    notice.append(close);
    if (!this.matches(":popover-open")) {
      this.showPopover();
    }
    this.ariaNotify?.(message);
    const timeout = Number(this.getAttribute("timeout"));
    if (timeout > 0) {
      const expire = () => {
        if (!toast.isConnected) {
          return;
        }
        if (toast.matches(":hover, :focus-within")) {
          setTimeout(expire, timeout);
          return;
        }
        this.dismiss(toast);
      };
      setTimeout(expire, timeout);
    }
  }
}

class UiCopy extends HTMLElement {
  #status = document.createElement("span");
  #timer = 0;

  constructor() {
    super();
    this.#status.setAttribute("role", "status");
    this.addEventListener("click", (event) => {
      if ((event.target as Element).closest("button")) {
        void this.#copy();
      }
    });
  }

  connectedCallback() {
    if (this.#status.parentElement !== this) {
      this.append(this.#status);
    }
  }

  async #copy() {
    const value = this.getAttribute("value");
    const target = document.getElementById(this.getAttribute("for") ?? "");
    let text = target?.innerText.trim() ?? "";
    if (value !== null) {
      text = value;
    } else if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      text = target.value;
    }
    if (!text) {
      return;
    }
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copied = false;
    }
    let message = this.getAttribute("label-copied") ?? "Copied";
    if (!copied) {
      message = this.getAttribute("label-failed") ?? "Copy failed";
    }
    if (message === lastCopyMessage) {
      message += "\u00a0";
    }
    lastCopyMessage = message;
    const icon = this.querySelector<HTMLElement>(
      '.icon[data-icon="copy"], .icon[data-icon="check"]',
    );
    clearTimeout(this.#timer);
    this.#status.textContent = "";
    requestAnimationFrame(() => {
      this.#status.textContent = message;
    });
    if (icon && copied) {
      icon.dataset.icon = "check";
    }
    this.#timer = window.setTimeout(() => {
      this.#status.textContent = "";
      if (icon) {
        icon.dataset.icon = "copy";
      }
    }, 2000);
  }
}

class UiTime extends HTMLElement {
  #timer = 0;

  connectedCallback() {
    this.#render();
    clearInterval(this.#timer);
    this.#timer = window.setInterval(() => this.#render(), 60_000);
  }

  disconnectedCallback() {
    clearInterval(this.#timer);
  }

  #render() {
    const time = this.querySelector("time[datetime]");
    if (!(time instanceof HTMLTimeElement)) {
      return;
    }
    const date = new Date(time.dateTime);
    if (Number.isNaN(date.getTime())) {
      return;
    }
    const locale = this.closest("[lang]")?.getAttribute("lang") || undefined;
    if (!time.title) {
      time.title = new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
    }
    const seconds = (date.getTime() - Date.now()) / 1000;
    const units: [Intl.RelativeTimeFormatUnit, number][] = [
      ["year", 31_536_000],
      ["month", 2_592_000],
      ["week", 604_800],
      ["day", 86_400],
      ["hour", 3_600],
      ["minute", 60],
    ];
    const [unit, size] = units.find(([, length]) => Math.abs(seconds) >= length) ?? [
      "second",
      Infinity,
    ];
    const amount = size === Infinity ? 0 : Math.round(seconds / size);
    time.textContent = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      amount,
      unit,
    );
  }
}

class UiTableSort extends HTMLElement {
  #status = document.createElement("span");

  constructor() {
    super();
    this.#status.setAttribute("role", "status");
    this.#status.className = "visually-hidden";
    this.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("thead th > button");
      if (button instanceof HTMLButtonElement && this.contains(button)) {
        this.#sort(button);
      }
    });
  }

  connectedCallback() {
    if (this.#status.parentElement !== this) {
      this.append(this.#status);
    }
    const headers = this.querySelector("table")?.tHead?.rows[0]?.cells ?? [];
    for (const header of headers) {
      if (header.querySelector("button") || !header.textContent.trim()) {
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.append(...header.childNodes);
      header.append(button);
    }
  }

  #sort(button: HTMLButtonElement) {
    const header = button.closest("th");
    const table = button.closest("table");
    const body = table?.tBodies[0];
    if (!header || !table || !body) {
      return;
    }
    const direction = header.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
    for (const cell of header.parentElement?.children ?? []) {
      cell.removeAttribute("aria-sort");
    }
    header.setAttribute("aria-sort", direction);
    const values = new Map(
      [...body.rows].map((row) => {
        const cell = row.cells[header.cellIndex];
        const time = cell?.querySelector("time[datetime]");
        const data = cell?.querySelector("data[value]");
        let value = cell?.textContent.trim() ?? "";
        if (time instanceof HTMLTimeElement) {
          value = String(Date.parse(time.dateTime));
        } else if (data instanceof HTMLDataElement) {
          value = data.value;
        }
        return [row, value];
      }),
    );
    const factor = direction === "ascending" ? 1 : -1;
    const rows = [...values.keys()].sort((first, second) => {
      const firstValue = values.get(first) ?? "";
      const secondValue = values.get(second) ?? "";
      const firstNumber = Number(firstValue);
      const secondNumber = Number(secondValue);
      if (
        firstValue &&
        secondValue &&
        Number.isFinite(firstNumber) &&
        Number.isFinite(secondNumber)
      ) {
        return factor * (firstNumber - secondNumber);
      }
      return factor * collator.compare(firstValue, secondValue);
    });
    for (const row of rows) {
      if ("moveBefore" in Element.prototype) {
        body.moveBefore(row, null);
      } else {
        body.append(row);
      }
    }
    const template = this.getAttribute(`label-${direction}`) ?? `Sorted by {column}, ${direction}`;
    this.#status.textContent = template.replace("{column}", button.textContent.trim());
  }
}

class UiTheme extends HTMLElement {
  #media = matchMedia("(prefers-color-scheme: dark)");
  #render = () => {
    const button = this.querySelector("button");
    const next = this.#scheme() === "dark" ? "light" : "dark";
    const icon = this.querySelector<HTMLElement>(".icon[data-icon]");
    if (icon) {
      icon.dataset.icon = next === "dark" ? "moon" : "sun";
    }
    if (button && !button.textContent.trim()) {
      button.ariaLabel = this.getAttribute(`label-${next}`) ?? `Switch to ${next} theme`;
    }
  };

  constructor() {
    super();
    this.addEventListener("click", (event) => {
      if (!(event.target as Element).closest("button")) {
        return;
      }
      const target = this.#scheme() === "dark" ? "light" : "dark";
      const system = this.#media.matches ? "dark" : "light";
      const cookie = this.#cookie();
      const secure = location.protocol === "https:" ? "; secure" : "";
      if (target === system) {
        document.cookie = `${cookie}=; path=/; max-age=0; samesite=lax${secure}`;
        this.#meta().content = "light dark";
      } else {
        document.cookie = `${cookie}=${target}; path=/; max-age=31536000; samesite=lax${secure}`;
        this.#meta().content = target;
      }
      for (const element of document.querySelectorAll("ui-theme")) {
        element.dispatchEvent(new Event("ui-theme-change"));
      }
    });
    this.addEventListener("ui-theme-change", this.#render);
  }

  connectedCallback() {
    const cookie = this.#cookie();
    const saved = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${cookie}=`))
      ?.slice(cookie.length + 1);
    const meta = this.#meta();
    if (
      (saved === "light" || saved === "dark") &&
      meta.content !== "light" &&
      meta.content !== "dark"
    ) {
      meta.content = saved;
    }
    this.#media.addEventListener("change", this.#render);
    this.#render();
  }

  disconnectedCallback() {
    this.#media.removeEventListener("change", this.#render);
  }

  #cookie() {
    return this.getAttribute("cookie") ?? "color-scheme";
  }

  #meta() {
    const existing = document.head.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (existing) {
      return existing;
    }
    const meta = document.createElement("meta");
    meta.name = "color-scheme";
    meta.content = "light dark";
    document.head.append(meta);
    return meta;
  }

  #scheme() {
    const content = this.#meta().content;
    if (content === "light" || content === "dark") {
      return content;
    }
    return this.#media.matches ? "dark" : "light";
  }
}

const elements: Record<string, CustomElementConstructor> = {
  "ui-tabs": UiTabs,
  "ui-toast": UiToast,
  "ui-copy": UiCopy,
  "ui-time": UiTime,
  "ui-table-sort": UiTableSort,
  "ui-theme": UiTheme,
};

for (const [name, element] of Object.entries(elements)) {
  if (!customElements.get(name)) {
    customElements.define(name, element);
  }
}

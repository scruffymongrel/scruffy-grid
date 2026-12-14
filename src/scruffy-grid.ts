/**
 * <scruffy-grid> — lightweight masonry layout custom element (light DOM)
 *
 * Config:
 *   - CSS `gap` property for spacing
 *   - `max-columns` attribute to cap column count
 *   - RTL-aware via computed `direction`
 *
 * Transition behaviour:
 *   - Items are always positioned instantly (no transform transitions)
 *   - New items appended after initial load fade in via opacity
 *
 * No-JS fallback:
 *   Style the element with `display: flex; flex-wrap: wrap; gap: …` in CSS.
 *   The component overrides to absolute positioning on connect.
 *
 * @example
 * ```html
 * <scruffy-grid style="gap: 16px" max-columns="4">
 *   <div>...</div>
 *   <div>...</div>
 * </scruffy-grid>
 * ```
 */

export class ScruffyGrid extends HTMLElement {
  #resizeObserver: ResizeObserver | null = null;
  #mutationObserver: MutationObserver | null = null;
  #rafId: number | null = null;
  #isConnected = false;
  #knownItems = new WeakSet<HTMLElement>();

  connectedCallback(): void {
    this.#isConnected = true;
    this.style.position = "relative";
    this.style.display = "block";

    this.#layout();

    this.#resizeObserver = new ResizeObserver(() => this.#scheduleLayout());
    this.#resizeObserver.observe(this);

    this.#mutationObserver = new MutationObserver(() => this.#scheduleLayout());
    this.#mutationObserver.observe(this, { childList: true });

    // Enable transitions after first paint
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (this.#isConnected) this.setAttribute("ready", "");
      });
    });
  }

  disconnectedCallback(): void {
    this.#isConnected = false;
    this.removeAttribute("ready");
    this.#resizeObserver?.disconnect();
    this.#mutationObserver?.disconnect();
    this.#resizeObserver = null;
    this.#mutationObserver = null;
    if (this.#rafId !== null) {
      cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  attributeChangedCallback(_name: string, oldVal: string | null, newVal: string | null): void {
    if (oldVal === newVal) return;
    this.#scheduleLayout();
  }

  #scheduleLayout(): void {
    if (this.#rafId !== null) return;
    this.#rafId = requestAnimationFrame(() => {
      this.#rafId = null;
      this.#layout();
    });
  }

  #layout(): void {
    const children = Array.from(this.children) as HTMLElement[];
    if (children.length === 0) {
      this.style.height = "0px";
      return;
    }

    const isReady = this.hasAttribute("ready");

    const computedStyle = getComputedStyle(this);
    const gap = parseFloat(computedStyle.gap) || 0;
    const rtl = computedStyle.direction === "rtl";
    const containerWidth = this.clientWidth;
    const itemWidth = children[0].getBoundingClientRect().width;
    if (itemWidth === 0) return;

    const colWidth = itemWidth + gap;
    let numCols = Math.max(1, Math.floor((containerWidth + gap) / colWidth));

    const maxCols = parseInt(this.getAttribute("max-columns") || "", 10);
    if (maxCols > 0) numCols = Math.min(numCols, maxCols);

    const totalGridWidth = numCols * itemWidth + (numCols - 1) * gap;
    const inset = (containerWidth - totalGridWidth) / 2;

    const colHeights = Array.from({ length: numCols }, () => 0);
    const newItems: HTMLElement[] = [];

    for (const child of children) {
      let shortest = 0;
      for (let i = 1; i < numCols; i++) {
        if (colHeights[i] < colHeights[shortest]) shortest = i;
      }

      const x = shortest * colWidth + inset;
      const y = colHeights[shortest];
      const isNew = !this.#knownItems.has(child);

      if (isNew && isReady) {
        child.style.opacity = "0";
        newItems.push(child);
      }

      child.style.position = "absolute";
      child.style.transform = rtl ? `translate(${-x}px, ${y}px)` : `translate(${x}px, ${y}px)`;

      this.#knownItems.add(child);
      colHeights[shortest] += child.getBoundingClientRect().height + gap;
    }

    this.style.height = `${Math.max(...colHeights) - gap}px`;

    if (newItems.length > 0) {
      requestAnimationFrame(() => {
        for (const item of newItems) {
          item.style.opacity = "1";
        }
      });
    }
  }
}

Object.defineProperty(ScruffyGrid, "observedAttributes", { value: ["max-columns"] });
customElements.define("scruffy-grid", ScruffyGrid);

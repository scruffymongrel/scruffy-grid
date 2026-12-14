/**
 * <scruffy-grid-portable> — self-contained masonry layout custom element (shadow DOM)
 *
 * Same layout algorithm as <scruffy-grid>, but encapsulates its styles
 * in shadow DOM for portability. Children are projected via <slot>.
 *
 * @example
 * ```html
 * <scruffy-grid-portable style="gap: 16px" max-columns="3">
 *   <div>...</div>
 * </scruffy-grid-portable>
 * ```
 */

export class ScruffyGridPortable extends HTMLElement {
  #resizeObserver: ResizeObserver | null = null;
  #rafId: number | null = null;
  #isConnected = false;
  #knownItems = new WeakSet<HTMLElement>();
  #slot: HTMLSlotElement;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>
:host {
  display: block;
  position: relative;
}
:host([ready]) ::slotted(*) {
  transition: opacity 0.3s ease;
}
</style><slot></slot>`;
    this.#slot = shadow.querySelector("slot")!;
  }

  connectedCallback(): void {
    this.#isConnected = true;

    this.#layout();

    this.#resizeObserver = new ResizeObserver(() => this.#scheduleLayout());
    this.#resizeObserver.observe(this);

    this.#slot.addEventListener("slotchange", this.#onSlotChange);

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
    this.#resizeObserver = null;
    this.#slot.removeEventListener("slotchange", this.#onSlotChange);
    if (this.#rafId !== null) {
      cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  attributeChangedCallback(_name: string, oldVal: string | null, newVal: string | null): void {
    if (oldVal === newVal) return;
    this.#scheduleLayout();
  }

  #onSlotChange = (): void => {
    this.#scheduleLayout();
  };

  #scheduleLayout(): void {
    if (this.#rafId !== null) return;
    this.#rafId = requestAnimationFrame(() => {
      this.#rafId = null;
      this.#layout();
    });
  }

  #layout(): void {
    const children = this.#slot.assignedElements() as HTMLElement[];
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

Object.defineProperty(ScruffyGridPortable, "observedAttributes", { value: ["max-columns"] });
customElements.define("scruffy-grid-portable", ScruffyGridPortable);

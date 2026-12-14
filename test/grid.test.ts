import { fileURLToPath } from "node:url";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { chromePath } from "./chrome.ts";

// Every case runs in a real Chrome against the source, served by Vite: the
// elements position children from measured sizes, which a simulated DOM lacks.

const TAGS = ["scruffy-grid", "scruffy-grid-portable"] as const;
type Tag = (typeof TAGS)[number];

interface Mount {
  tag: Tag;
  /** Width of the grid in px. */
  width: number;
  gap: number;
  itemWidth: number;
  /** One child per entry, of that height in px. */
  heights: number[];
  maxColumns?: number;
  rtl?: boolean;
}

interface Layout {
  /** Each child's box, relative to the grid's top-left corner. */
  items: { x: number; y: number; right: number; opacity: string; position: string }[];
  width: number;
  height: number;
  ready: boolean;
}

let server: ViteDevServer;
let browser: Browser;
let page: Page;
let fixture: string;

beforeAll(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("..", import.meta.url)),
    configFile: false,
    logLevel: "error",
    server: { port: 0, host: "127.0.0.1" },
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("Vite did not report a port");
  fixture = `http://127.0.0.1:${address.port}/test/fixture.html`;
  browser = await puppeteer.launch({ executablePath: chromePath(), args: ["--no-sandbox"] });
});

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

beforeEach(async () => {
  page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 800 });
  await page.goto(fixture);
  await page.waitForFunction(
    () =>
      customElements.get("scruffy-grid") !== undefined &&
      customElements.get("scruffy-grid-portable") !== undefined,
  );
});

afterEach(async () => {
  await page?.close();
});

/** Let observers fire and the scheduled layout run. */
async function settle(): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let frames = 5;
        const tick = (): void => {
          frames -= 1;
          if (frames === 0) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

async function mount(options: Mount): Promise<void> {
  await page.evaluate((o) => {
    const wrapper = document.createElement("div");
    wrapper.id = "wrapper";
    wrapper.style.width = `${o.width}px`;
    if (o.rtl) wrapper.dir = "rtl";
    const grid = document.createElement(o.tag);
    grid.id = "grid";
    grid.style.gap = `${o.gap}px`;
    if (o.maxColumns !== undefined) grid.setAttribute("max-columns", String(o.maxColumns));
    for (const height of o.heights) {
      const item = document.createElement("div");
      item.style.width = `${o.itemWidth}px`;
      item.style.height = `${height}px`;
      grid.append(item);
    }
    wrapper.append(grid);
    document.body.append(wrapper);
  }, options);
  await settle();
}

async function layout(): Promise<Layout> {
  return page.evaluate(() => {
    const grid = document.querySelector<HTMLElement>("#grid");
    if (!grid) throw new Error("no grid");
    const box = grid.getBoundingClientRect();
    return {
      items: [...grid.children].map((child) => {
        const rect = child.getBoundingClientRect();
        const style = getComputedStyle(child);
        return {
          x: rect.left - box.left,
          y: rect.top - box.top,
          right: box.right - rect.right,
          opacity: (child as HTMLElement).style.opacity,
          position: style.position,
        };
      }),
      width: box.width,
      height: box.height,
      ready: grid.hasAttribute("ready"),
    };
  });
}

const base = { width: 700, gap: 16, itemWidth: 200 };

describe.each(TAGS)("<%s>", (tag) => {
  it("fits as many columns as the width allows and centres them", async () => {
    await mount({ tag, ...base, heights: [100, 100, 100] });
    const { items } = await layout();
    // floor((700 + 16) / 216) = 3 columns, 632px wide, so 34px either side.
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [34, 0],
      [250, 0],
      [466, 0],
    ]);
  });

  it("puts each item in the shortest column", async () => {
    await mount({ tag, ...base, heights: [100, 200, 50, 80, 60] });
    const { items } = await layout();
    // Fourth goes under the 50px item; fifth under the 100px one.
    expect([items[3]?.x, items[3]?.y]).toEqual([466, 66]);
    expect([items[4]?.x, items[4]?.y]).toEqual([34, 116]);
  });

  it("makes the host as tall as its tallest column", async () => {
    await mount({ tag, ...base, heights: [100, 200, 50, 80] });
    expect((await layout()).height).toBe(200);
  });

  it("caps the column count with max-columns, and follows changes to it", async () => {
    await mount({ tag, ...base, heights: [100, 100, 100], maxColumns: 2 });
    let { items } = await layout();
    // Two columns are 416px wide, so 142px either side; the third item wraps.
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [142, 0],
      [358, 0],
      [142, 116],
    ]);

    await page.evaluate(() => document.querySelector("#grid")?.setAttribute("max-columns", "1"));
    await settle();
    ({ items } = await layout());
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [250, 0],
      [250, 116],
      [250, 232],
    ]);
  });

  it("fills from the right when the direction is rtl", async () => {
    await mount({ tag, ...base, heights: [100, 100, 100], rtl: true });
    const { items } = await layout();
    expect(items.map((item) => [item.right, item.y])).toEqual([
      [34, 0],
      [250, 0],
      [466, 0],
    ]);
  });

  it("lays out again when its width changes", async () => {
    await mount({ tag, ...base, heights: [100, 100, 100] });
    await page.evaluate(() => {
      const wrapper = document.querySelector<HTMLElement>("#wrapper");
      if (wrapper) wrapper.style.width = "480px";
    });
    await settle();
    const { items, height } = await layout();
    // floor((480 + 16) / 216) = 2 columns, 32px either side.
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [32, 0],
      [248, 0],
      [32, 116],
    ]);
    expect(height).toBe(216);
  });

  it("places appended items and fades them in, leaving the others alone", async () => {
    await mount({ tag, ...base, heights: [100, 200, 50] });
    expect((await layout()).ready).toBe(true);

    // Record every opacity the new item is given, in order.
    const opacities = await page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const item = document.createElement("div");
          item.style.width = "200px";
          item.style.height = "80px";
          const seen: string[] = [];
          const observer = new MutationObserver(() => {
            if (seen.at(-1) !== item.style.opacity) seen.push(item.style.opacity);
            if (item.style.opacity === "1") {
              observer.disconnect();
              resolve(seen);
            }
          });
          observer.observe(item, { attributes: true, attributeFilter: ["style"] });
          document.querySelector("#grid")?.append(item);
        }),
    );
    expect(opacities).toEqual(["0", "1"]);

    const { items } = await layout();
    expect([items[3]?.x, items[3]?.y]).toEqual([466, 66]);
    expect(items.slice(0, 3).map((item) => item.opacity)).toEqual(["", "", ""]);
  });

  it("closes the gap when an item is removed", async () => {
    await mount({ tag, ...base, heights: [100, 200, 50, 80] });
    await page.evaluate(() => document.querySelector("#grid")?.children[2]?.remove());
    await settle();
    const { items, height } = await layout();
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [34, 0],
      [250, 0],
      [466, 0],
    ]);
    expect(height).toBe(200);
  });

  it("collapses to nothing when empty", async () => {
    await mount({ tag, ...base, heights: [] });
    expect((await layout()).height).toBe(0);
  });

  it("clears its ready state when removed, and recovers when put back", async () => {
    await mount({ tag, ...base, heights: [100, 100] });
    const detached = await page.evaluate(() => {
      const grid = document.querySelector("#grid");
      grid?.remove();
      const ready = grid?.hasAttribute("ready");
      if (grid) document.querySelector("#wrapper")?.append(grid);
      return ready;
    });
    expect(detached).toBe(false);

    await settle();
    const { items, ready } = await layout();
    expect(ready).toBe(true);
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [34, 0],
      [250, 0],
    ]);
  });
});

describe("without JavaScript", () => {
  it("falls back to a wrapped flex layout that stays in the flow", async () => {
    await page.setJavaScriptEnabled(false);
    await page.setContent(`
      <style>
        * { box-sizing: border-box; margin: 0; }
        scruffy-grid { display: flex; flex-wrap: wrap; gap: 16px; width: 700px; }
        scruffy-grid > div { width: 200px; height: 100px; }
      </style>
      <scruffy-grid id="grid"><div></div><div></div><div></div><div></div></scruffy-grid>
    `);
    const { items, height } = await layout();
    expect(items.map((item) => item.position)).toEqual(["static", "static", "static", "static"]);
    // Three to a row, the fourth wrapping underneath.
    expect(items.map((item) => [item.x, item.y])).toEqual([
      [0, 0],
      [216, 0],
      [432, 0],
      [0, 116],
    ]);
    expect(height).toBe(216);
  });
});

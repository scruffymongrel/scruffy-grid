# scruffy-grid

Masonry layout that works the same in every browser. One custom element, no
dependencies, 742 bytes over the wire.

It places same-width, variable-height children into columns, each one in
whichever column is currently shortest. Without JavaScript the same markup is a
plain wrapped flex layout, so nothing is lost if the script never arrives.

## Why not native CSS masonry?

CSS is learning to do this itself, with `display: grid-lanes` (the feature
long known as CSS masonry). But support is patchy: Safari has shipped it, and
Chrome 159 does not have it (checked December 2026). See
[caniuse](https://caniuse.com/css-grid-lanes) for the current picture.

Until it is everywhere, using it means maintaining two layouts, the native one
and a fallback, which will not place items identically. scruffy-grid gives you
one behaviour in every browser today, for less than a kilobyte. It is easy to
retire when the time comes: the markup stays as it is, and the layout moves
into a few lines of CSS.

## Two variants

| Entry point             | Element                   | Brotli | gzip   | Notes                          |
| ----------------------- | ------------------------- | ------ | ------ | ------------------------------ |
| `scruffy-grid`          | `<scruffy-grid>`          | 742 B  | 870 B  | Light DOM: you provide the CSS |
| `scruffy-grid-portable` | `<scruffy-grid-portable>` | 849 B  | 1010 B | Shadow DOM: styles built in    |

Each is a single self-contained file. Import only the one you use.

## Usage

Not on npm yet. Clone the repository and run `pnpm install && pnpm run build`,
then use the files in `dist/`.

### Light DOM

```html
<script type="module" src="./scruffy-grid.js"></script>

<style>
  scruffy-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }

  /* New items fade in. */
  scruffy-grid[ready] > * {
    transition: opacity 0.3s ease;
  }
</style>

<scruffy-grid>
  <div class="card">...</div>
  <div class="card">...</div>
</scruffy-grid>
```

### Portable (shadow DOM)

```html
<script type="module" src="./scruffy-grid-portable.js"></script>

<scruffy-grid-portable style="gap: 16px">
  <div class="card">...</div>
</scruffy-grid-portable>
```

The fade is built in, so no other CSS is needed.

## Configuration

| What            | How                                | Notes                                |
| --------------- | ---------------------------------- | ------------------------------------ |
| Spacing         | `scruffy-grid { gap: 20px; }`      | The standard CSS `gap` property      |
| Column width    | Give the children a width          | Every child should be the same width |
| Maximum columns | `<scruffy-grid max-columns="3">`   | Leave it off for as many as fit      |
| Right to left   | `<div dir="rtl"><scruffy-grid>...` | Reads the computed `direction`       |

Columns are centred in the space available.

## What moves, and when

| Trigger    | Existing items           | New items      |
| ---------- | ------------------------ | -------------- |
| First load | Placed at once           | Placed at once |
| Resize     | Jump to their new places |                |
| Append     | Jump to their new places | Fade in        |
| Remove     | Jump to their new places |                |

The element sets a `ready` attribute two frames after it connects. Fades only
apply from then on, so nothing fades during the first paint.

## Changing the contents

Add or remove children and the layout follows:

```js
grid.append(card); // one
grid.append(fragment); // several at once
card.remove();
```

## Using native masonry where it exists

If you would sooner hand over to the browser wherever it can do the job, load
scruffy-grid only where it cannot:

```html
<style>
  /* 1. No JavaScript, no native masonry: a wrapped row layout. */
  scruffy-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }

  /* 2. Native masonry: let the browser do it. */
  @supports (display: grid-lanes) {
    scruffy-grid {
      display: grid-lanes;
      grid-template-columns: repeat(auto-fill, 200px);
      justify-content: center;
    }
  }
</style>

<scruffy-grid>
  <div class="card">...</div>
  <div class="card">...</div>
</scruffy-grid>

<script type="module">
  // 3. Everyone else: load the element.
  if (!CSS.supports("display", "grid-lanes")) {
    import("./scruffy-grid.js");
  }
</script>
```

The native branch is written from the specification and has not been tested
here against a browser that supports it.

## How it works

1. Reads `gap` from the element's computed style.
2. Measures the first child to get the column width.
3. Works out the column count: `floor((width + gap) / (itemWidth + gap))`.
4. Puts each child in the shortest column, with `transform: translate(x, y)`.
5. Sets its own height to the tallest column.

A `ResizeObserver` reruns this when the width changes, and a
`MutationObserver` (or `slotchange`, in the portable variant) when the children
do. Both are removed when the element leaves the page.

## Development

```sh
pnpm install
pnpm run hooks   # once: install the git hooks
pnpm run dev     # the demo page, index.html
pnpm run build   # dist/, and a size report
pnpm run check   # format, lint, types, build and tests
```

It uses [Vite+](https://viteplus.dev) and tsrs. The tests run every case
against both elements in a real Chrome, because the layout depends on measured
sizes. They look for a browser in `CHROME_PATH`, then in the usual install
locations.

## Licence

MIT

# NgxIconsExtra

[![npm version](https://badge.fury.io/js/ngx-icons-extra.svg)](https://badge.fury.io/js/ngx-icons-extra)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Angular](https://img.shields.io/badge/Angular-22+-red.svg)](https://angular.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-blue.svg)](https://www.typescriptlang.org)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/ngx-icons-extra)](https://bundlephobia.com/package/ngx-icons-extra)
[![Downloads](https://img.shields.io/npm/dm/ngx-icons-extra.svg)](https://www.npmjs.com/package/ngx-icons-extra)
[![Demo](https://img.shields.io/badge/demo-online-brightgreen.svg)](https://ngx-icons-extra-workspace.pages.dev)

An Angular library for displaying Iconify icons with optimized performance and a modern developer experience.

## 🚀 Features

- **Optimized performance** with `OnPush` change detection
- **Modern API** using Angular signals
- **Standalone components** - compatible with Angular 22+
- **More than 100,000 icons** from all Iconify collections
- **Full customization** with size, color, rotation, and flip
- **Complete TypeScript support** with strict typing
- **Optimized bundle** with tree-shaking

## 📦 Installation

```bash
npm install ngx-icons-extra
# or with pnpm
pnpm add ngx-icons-extra
```

## 🛠️ Setup

### 1. Configure HttpClient

`IconifyService` needs `HttpClient` to fetch icons from the Iconify API. In your `app.config.ts`:

```typescript
import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withFetch()),
    // ... other providers
  ],
};
```

### 2. Use the component

```typescript
import { NgxIcon } from 'ngx-icons-extra';
import { Component } from '@angular/core';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [NgxIcon],
  template: ` <ngx-icon collection="mdi" icon="home" /> `,
})
export class ExampleComponent {}
```

## 📖 Basic Usage

### Basic syntax

```html
<!-- Simple icon -->
<ngx-icon collection="mdi" icon="home" />

<!-- With custom size -->
<ngx-icon collection="mdi" icon="home" width="24" height="24" />

<!-- With color -->
<ngx-icon collection="mdi" icon="home" color="#ff6b6b" />

<!-- With rotation -->
<ngx-icon collection="mdi" icon="home" rotate="90deg" />

<!-- With flip -->
<ngx-icon collection="mdi" icon="home" flip="horizontal" />
```

### Popular collections

| Collection            | Prefix      | Example                                           |
| --------------------- | ----------- | ------------------------------------------------- |
| Material Design Icons | `mdi`       | `<ngx-icon collection="mdi" icon="home" />`       |
| Font Awesome          | `fa`        | `<ngx-icon collection="fa" icon="home" />`        |
| Heroicons             | `heroicons` | `<ngx-icon collection="heroicons" icon="home" />` |
| Tabler Icons          | `tabler`    | `<ngx-icon collection="tabler" icon="home" />`    |
| Lucide                | `lucide`    | `<ngx-icon collection="lucide" icon="home" />`    |

## 🎨 Advanced Customization

### Available props

| Prop         | Type                | Description              | Example                        |
| ------------ | ------------------- | ------------------------ | ------------------------------ |
| `collection` | `string` (required) | Collection prefix        | `"mdi"`                        |
| `icon`       | `string` (required) | Icon name                | `"home"`                       |
| `width`      | `string \| number`  | Icon width               | `"24"` or `24`                 |
| `height`     | `string \| number`  | Icon height              | `"24"` or `24`                 |
| `color`      | `string`            | Icon color               | `"#ff6b6b"`                    |
| `rotate`     | `string \| number`  | Rotation (integers `-3..3` = quarter turns, other numbers/`deg` = degrees, `%` = percentage of turn) | `"90deg"`, `"25%"`, or `1` |
| `flip`       | `string`            | Flip                     | `"horizontal"` or `"vertical"` |

> `rotate` treats integer numeric or unitless values from `-3` to `3` as Iconify quarter-turns (`-3` = 90°, `-2` = 180°, `-1` = 270°/−90°, `0` = 0°, `1` = 90°, `2` = 180°, `3` = 270°), while numeric or unitless values outside that range (such as `45`, `90`, `180`, `270`) remain legacy degrees. Explicit degree strings such as `"90deg"` or `"45deg"` are always degrees (including arbitrary/fractional degrees), and percentage strings such as `"25%"` map 100% to a full turn. **Breaking change from 22.0.x (shipped in 22.1.0):** numeric or unitless `1`, `2`, and `3` previously meant `1°`, `2°`, and `3°`, but now mean `90°`, `180°`, and `270°`. If you intended `1°`, `2°`, or `3°`, use explicit degree strings such as `"1deg"`, `"2deg"`, or `"3deg"`.

### Practical examples

```html
<!-- Icon button -->
<button mat-button>
  <ngx-icon collection="mdi" icon="download" width="20" height="20" />
  Download
</button>

<!-- Animated icon on hover -->
<ngx-icon
  collection="mdi"
  icon="heart"
  color="#e74c3c"
  style="transition: transform 0.2s; cursor: pointer;"
  (mouseenter)="rotate = '45deg'"
  (mouseleave)="rotate = '0deg'"
  [rotate]="rotate"
/>

<!-- Responsive icon -->
<ngx-icon collection="heroicons" icon="user" width="100%" height="100%" />
```

## 🔧 Service Configuration

For advanced configuration, you can inject `IconifyService`:

```typescript
import { NgxIcon, IconifyService } from 'ngx-icons-extra';
import { Component, inject } from '@angular/core';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [NgxIcon],
  template: `<!-- template -->`,
})
export class ExampleComponent {
  private iconify = inject(IconifyService);

  loadCustomIcon() {
    this.iconify
      .loadIcon('mdi', 'home', {
        width: 32,
        height: 32,
        color: '#ff6b6b',
      })
      .subscribe((svg) => {
        console.log('SVG loaded:', svg);
      });
  }
}
```

### Service options

Service request options also include `box: true`, which draws an Iconify-compatible transparent rectangle matching the final `viewBox` (`fill="rgba(255, 255, 255, 0)"`, no stroke) for design tools that ignore `viewBox`. It is a transparent layout helper, not a visible border; use CSS or SVG styling if you want an outline.

The `color` option applies the validated color to icon paint (`currentColor` attributes and styles), SMIL color animation values (`animate`, `animateColor`, and `set` targeting paint/color properties), and the root `<svg>` `color` attribute.

### Server-side rendering (SSR)

On the server, icon requests register with Angular's `PendingTasks` so SSR waits for an initial icon fetch to finish, while retries and `Retry-After` cooldowns are skipped. Failed server requests are surfaced immediately instead of stalling rendering or hydration. Browser requests do not register `PendingTasks` and still retry transient errors.

Resolved icon data is handed to the client through Angular's `TransferState`. Persistence is coalesced once per batch response and the transferred payload is capped by serialized byte size, keeping hydrated icons reusable without unbounded HTML payloads.

### Sanitization and CSS support

Icon SVG bodies are sanitized before rendering. Scripts, event handlers, `foreignObject`, external URLs, and unsafe CSS are rejected or removed. Unsupported harmless SVG wrappers and attributes are stripped instead of failing the whole icon.

Inline `<style>` blocks are scoped to the icon by resolving safe selectors and inlining declarations, so styles never leak into the host document. Supported selectors are tag names, IDs, classes, compound combinations of those, and descendant combinators (for example `path`, `#id`, `.cls path`). Universal, pseudo, attribute, sibling, and child combinators are not supported. Supported declarations cover paint, stroke, typography, masks, filters, and markers; layout-related declarations such as `display`, `visibility`, `transform`, and `pointer-events` are stripped from stylesheet rules.

CSS keyframe and conditional at-rules such as `@keyframes`, `@media`, and `@import`, along with `animation` declarations, are intentionally stripped. Supported CSS animation elements inside the SVG body, such as `animate`, `animateColor`, `animateTransform`, `animateMotion`, `mpath`, and `set`, are preserved.

## 🎯 Best Practices

### 1. Use consistent sizes

```html
<!-- ✅ Good - uses consistent units -->
<ngx-icon collection="mdi" icon="home" width="24" height="24" />

<!-- ❌ Avoid - mixes units -->
<ngx-icon collection="mdi" icon="home" width="24px" height="2rem" />
```

### 2. Take advantage of responsive sizing

```html
<!-- ✅ Good - responsive with CSS -->
<div class="icon-container">
  <ngx-icon collection="mdi" icon="home" width="100%" height="100%" />
</div>

<style>
  .icon-container {
    width: 24px;
    height: 24px;
  }
</style>
```

### 3. Prefer lightweight collections

```html
<!-- ✅ Good - specific collection -->
<ngx-icon collection="mdi" icon="home" />

<!-- ❌ Avoid - very large collections when not needed -->
<ngx-icon collection="icon-park" icon="home" />
```

## 🌐 Demo

You can see an interactive demo of the library at:

- **Online demo**: [https://ngx-icons-extra-workspace.pages.dev/](https://ngx-icons-extra-workspace.pages.dev/)
- **Local demo**: Run `ng serve` and navigate to `http://localhost:4200`
- **Icon explorer**: Navigate to `/collections/{prefix}` to explore any collection

## 📚 References

- [Iconify Icon Sets](https://icon-sets.iconify.design/) - Explore all available collections
- [Iconify API](https://iconify.design/docs/api/) - API documentation
- [Angular Signals](https://angular.dev/guide/signals) - Learn more about Angular signals

## 🤝 Contributing

Contributions are welcome. Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 📦 Publishing

### For developers

If you want to contribute to the library:

```bash
# Install dependencies (the workspace uses pnpm)
pnpm install

# Build the library
pnpm run lib:build

# Verify the package without publishing
pnpm run lib:publish:dry

# Publish to npm
pnpm run lib:publish
```

### Versioning

Versioning follows semantic versioning with a specific structure:

```
MAJOR.MINOR.PATCH
```

- **MAJOR**: Always matches the compatible Angular version (e.g., 22.x.x for Angular 22)
- **MINOR**: New features or important changes in the library
- **PATCH**: Bug fixes and minor improvements

```bash
# Update version (example for Angular 22)
pnpm run lib:version:patch  # 22.0.0 -> 22.0.1
pnpm run lib:version:minor  # 22.0.0 -> 22.1.0
pnpm run lib:version:major  # 22.0.0 -> 23.0.0 (for a new Angular version)
```

---

**Created with ❤️ by [MrNizzy](https://github.com/MrNizzy)**

import { isPlatformServer } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { isSafeCssDimensionValue } from './css-validation';
import { IconifyService, IconRequestOptions } from './iconify.service';

const RELATIVE_CSS_FUNCTION_PATTERN = /\b(?:var|env)\s*\(/i;
const RELATIVE_CSS_UNIT_PATTERN =
  /(?:\d|\.)(?:em|rem|ex|ch|cap|ic|rex|rch|ric|rcap|lh|rlh|vw|vh|vmin|vmax|vb|vi|svw|svh|svmin|svmax|svi|svb|lvw|lvh|lvmin|lvmax|lvi|lvb|dvw|dvh|dvmin|dvmax|dvi|dvb|cqw|cqh|cqmin|cqmax|cqi|cqb)\b/i;
const HOST_STYLE_PROPERTIES = {
  WIDTH: 'width',
  HEIGHT: 'height',
  ASPECT_RATIO: 'aspect-ratio',
} as const;
type HostStyleProperty =
  (typeof HOST_STYLE_PROPERTIES)[keyof typeof HOST_STYLE_PROPERTIES];
const HOST_STYLE_PROPERTY_LIST: readonly HostStyleProperty[] = [
  HOST_STYLE_PROPERTIES.WIDTH,
  HOST_STYLE_PROPERTIES.HEIGHT,
  HOST_STYLE_PROPERTIES.ASPECT_RATIO,
];
const HOST_STYLE_OWNERSHIP_ATTRIBUTE = 'data-ngx-icon-host-styles';
const HOST_STYLE_OWNERSHIP_ENCODED_PREFIX = 'enc:';
const HOST_ASPECT_RATIO_CUSTOM_PROPERTY = '--ngx-icon-aspect-ratio';

interface HostStyleOriginal {
  value: string;
  priority: string;
}

interface HostStyleOwnershipEntry extends HostStyleOriginal {
  property: HostStyleProperty;
}

function isHostStyleProperty(value: string): value is HostStyleProperty {
  return (HOST_STYLE_PROPERTY_LIST as readonly string[]).includes(value);
}

function encodeHostStyleOwnership(
  entries: readonly HostStyleOwnershipEntry[],
): string {
  const payload = entries.map(({ property, value, priority }) => [
    property,
    value,
    priority,
  ]);
  const encoded = encodeURIComponent(JSON.stringify(payload)).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${HOST_STYLE_OWNERSHIP_ENCODED_PREFIX}${encoded}`;
}

function parseHostStyleOwnership(raw: string): HostStyleOwnershipEntry[] | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith(HOST_STYLE_OWNERSHIP_ENCODED_PREFIX)) {
    try {
      const decoded: unknown = JSON.parse(
        decodeURIComponent(
          trimmed.slice(HOST_STYLE_OWNERSHIP_ENCODED_PREFIX.length),
        ),
      );
      if (!Array.isArray(decoded)) {
        return null;
      }
      const entries: HostStyleOwnershipEntry[] = [];
      for (const item of decoded) {
        if (!Array.isArray(item) || item.length < 3) {
          continue;
        }
        const [property, value, priority] = item;
        if (typeof property !== 'string' || !isHostStyleProperty(property)) {
          continue;
        }
        if (typeof value !== 'string') {
          continue;
        }
        entries.push({
          property,
          value,
          priority: priority === 'important' ? 'important' : '',
        });
      }
      return entries;
    } catch {
      return null;
    }
  }
  return trimmed
    .split(/\s+/)
    .filter(isHostStyleProperty)
    .map((property) => ({ property, value: '', priority: '' }));
}

function isRelativeCssDimension(value: string | null): boolean {
  if (value === null) {
    return false;
  }
  return (
    value.includes('%') ||
    RELATIVE_CSS_FUNCTION_PATTERN.test(value) ||
    RELATIVE_CSS_UNIT_PATTERN.test(value)
  );
}

function extractSvgAspectRatio(markup: string): string | null {
  const match = /\bviewBox="([^"]+)"/.exec(markup);
  if (!match) {
    return null;
  }
  const parts = match[1].trim().split(/\s+/).map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }
  const width = parts[2];
  const height = parts[3];
  if (width <= 0 || height <= 0) {
    return null;
  }
  return `${width} / ${height}`;
}

interface SvgDimensions {
  width: string | null;
  height: string | null;
}

function extractSvgDimensions(markup: string): SvgDimensions {
  const rootTagMatch = /<svg\b[^>]*>/i.exec(markup);
  if (!rootTagMatch) {
    return { width: null, height: null };
  }
  const rootTag = rootTagMatch[0];
  const widthMatch = /\bwidth="([^"]*)"/i.exec(rootTag);
  const heightMatch = /\bheight="([^"]*)"/i.exec(rootTag);
  return {
    width: widthMatch ? widthMatch[1] : null,
    height: heightMatch ? heightMatch[1] : null,
  };
}

function isAutoDimension(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLowerCase() === 'auto';
}

function toHostCssDimension(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? `${value}px` : null;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || /^(?:auto|unset|undefined|none)$/i.test(trimmed)) {
    return null;
  }
  if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    return `${trimmed}px`;
  }
  return isSafeCssDimensionValue(trimmed) ? trimmed : null;
}

@Component({
  selector: 'ngx-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: ``,
  host: {
    '[innerHTML]': 'renderedSvg()',
  },
  styles: `
    ngx-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    :where(ngx-icon) {
      aspect-ratio: var(--ngx-icon-aspect-ratio, auto);
    }

    ngx-icon svg {
      display: block;
      flex-shrink: 0;
      width: 100%;
      height: 100%;
    }
  `,
})
export class NgxIcon {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly domSanitizer = inject(DomSanitizer);
  private readonly iconify = inject(IconifyService);
  public readonly collection = input.required<string>();
  public readonly icon = input.required<string>();
  public readonly width = input<IconRequestOptions['width'] | undefined>(undefined);
  public readonly height = input<IconRequestOptions['height'] | undefined>(undefined);
  public readonly color = input<IconRequestOptions['color'] | undefined>(undefined);
  public readonly flip = input<IconRequestOptions['flip'] | undefined>(undefined);
  public readonly rotate = input<IconRequestOptions['rotate'] | undefined>(undefined);

  readonly svg = signal<SafeHtml | null>(null);
  private readonly initialSvg = signal<SafeHtml | null>(null);
  readonly renderedSvg = computed(() => this.svg() ?? this.initialSvg());
  readonly error = signal<unknown>(null);
  private readonly explicitHostWidth = computed(() => toHostCssDimension(this.width()));
  private readonly explicitHostHeight = computed(() => toHostCssDimension(this.height()));
  private readonly relativeHostWidth = computed(() =>
    isRelativeCssDimension(this.explicitHostWidth()),
  );
  private readonly relativeHostHeight = computed(() =>
    isRelativeCssDimension(this.explicitHostHeight()),
  );
  private readonly svgWidth = signal<string | null>(null);
  private readonly svgHeight = signal<string | null>(null);
  readonly hostWidth = computed(() => {
    const explicit = this.explicitHostWidth();
    if (explicit !== null) {
      return explicit;
    }
    return isAutoDimension(this.width()) ? this.svgWidth() : null;
  });
  readonly hostHeight = computed(() => {
    const explicit = this.explicitHostHeight();
    if (explicit !== null) {
      return explicit;
    }
    return isAutoDimension(this.height()) ? this.svgHeight() : null;
  });
  private readonly svgAspectRatio = signal<string | null>(null);
  readonly hostAspectRatio = computed(() => {
    const width = this.hostWidth();
    const height = this.hostHeight();
    if (width !== null && height !== null) {
      return null;
    }
    return this.svgAspectRatio();
  });
  private readonly hostStyleOriginals = new Map<string, HostStyleOriginal>();
  private readonly hostStyleOverrides = new Map<string, string>();
  private readonly hostStyleLastWritten = new Map<string, HostStyleOriginal>();

  constructor() {
    const initialMarkup = this.elementRef.nativeElement.innerHTML.trim();
    if (initialMarkup.length > 0) {
      this.initialSvg.set(this.domSanitizer.bypassSecurityTrustHtml(initialMarkup));
    }
    this.claimServerRenderedHostStyles();

    let isInitialEffectRun = true;
    effect(() => {
      this.applyHostStyle(HOST_STYLE_PROPERTIES.WIDTH, this.hostWidth());
      this.applyHostStyle(HOST_STYLE_PROPERTIES.HEIGHT, this.hostHeight());
      this.applyHostAspectRatio(this.hostAspectRatio());
    });

    effect((onCleanup) => {
      const isInitialRun = isInitialEffectRun;
      isInitialEffectRun = false;
      const collection = this.collection();
      const icon = this.icon();
      this.svg.set(null);
      this.svgWidth.set(null);
      this.svgHeight.set(null);
      this.svgAspectRatio.set(null);
      this.error.set(null);
      if (!isInitialRun) {
        this.initialSvg.set(null);
      }

      if (!collection || !icon) {
        this.initialSvg.set(null);
        return;
      }

      const options = {
        width: this.relativeHostWidth() ? '100%' : this.width(),
        height: this.relativeHostHeight() ? '100%' : this.height(),
        color: this.color(),
        flip: this.flip(),
        rotate: this.rotate(),
      };

      const sub = this.iconify.loadIcon(collection, icon, options).subscribe({
        next: (svg) => {
          const markup = String(svg);
          const dimensions = extractSvgDimensions(markup);
          this.initialSvg.set(null);
          this.svg.set(svg);
          this.svgAspectRatio.set(extractSvgAspectRatio(markup));
          this.svgWidth.set(
            dimensions.width === null ? null : toHostCssDimension(dimensions.width),
          );
          this.svgHeight.set(
            dimensions.height === null ? null : toHostCssDimension(dimensions.height),
          );
          this.error.set(null);
        },
        error: (error: unknown) => {
          this.initialSvg.set(null);
          this.svg.set(null);
          this.svgWidth.set(null);
          this.svgHeight.set(null);
          this.svgAspectRatio.set(null);
          this.error.set(error);
        },
      });

      onCleanup(() => sub.unsubscribe());
    });
  }

  private hasExternalHostStyleMutation(property: HostStyleProperty): boolean {
    if (!this.hostStyleOverrides.has(property)) {
      return false;
    }
    const lastWritten = this.hostStyleLastWritten.get(property);
    if (!lastWritten) {
      return false;
    }
    const style = this.elementRef.nativeElement.style;
    return (
      style.getPropertyValue(property) !== lastWritten.value ||
      style.getPropertyPriority(property) !== lastWritten.priority
    );
  }

  private claimServerRenderedHostStyles(): void {
    const host = this.elementRef.nativeElement;
    const ownership = host.getAttribute(HOST_STYLE_OWNERSHIP_ATTRIBUTE);
    if (ownership === null) {
      return;
    }
    const entries = parseHostStyleOwnership(ownership);
    if (entries !== null) {
      for (const { property, value, priority } of entries) {
        if (value) {
          host.style.setProperty(property, value, priority);
        } else {
          host.style.removeProperty(property);
        }
      }
    }
    host.removeAttribute(HOST_STYLE_OWNERSHIP_ATTRIBUTE);
  }

  private syncHostStyleOwnership(): void {
    const host = this.elementRef.nativeElement;
    const entries: HostStyleOwnershipEntry[] = [];
    for (const property of HOST_STYLE_PROPERTY_LIST) {
      if (!this.hostStyleOverrides.has(property)) {
        continue;
      }
      const original = this.hostStyleOriginals.get(property);
      entries.push({
        property,
        value: original?.value ?? '',
        priority: original?.priority ?? '',
      });
    }
    if (entries.length === 0) {
      host.removeAttribute(HOST_STYLE_OWNERSHIP_ATTRIBUTE);
    } else {
      host.setAttribute(
        HOST_STYLE_OWNERSHIP_ATTRIBUTE,
        encodeHostStyleOwnership(entries),
      );
    }
  }

  private applyHostStyle(property: HostStyleProperty, value: string | null): void {
    const style = this.elementRef.nativeElement.style;
    if (this.hasExternalHostStyleMutation(property)) {
      this.hostStyleOverrides.delete(property);
      this.hostStyleLastWritten.delete(property);
      this.hostStyleOriginals.delete(property);
      if (value === null) {
        this.syncHostStyleOwnership();
        return;
      }
    }
    const activeValue = this.hostStyleOverrides.get(property);
    if (value === null) {
      if (activeValue === undefined) {
        return;
      }
      const original = this.hostStyleOriginals.get(property);
      this.hostStyleOverrides.delete(property);
      this.hostStyleLastWritten.delete(property);
      this.hostStyleOriginals.delete(property);
      if (original && original.value) {
        style.setProperty(property, original.value, original.priority);
      } else {
        style.removeProperty(property);
      }
      this.syncHostStyleOwnership();
      return;
    }
    if (activeValue === undefined) {
      this.hostStyleOriginals.set(property, {
        value: style.getPropertyValue(property),
        priority: style.getPropertyPriority(property),
      });
    }
    const lastWritten = this.hostStyleLastWritten.get(property);
    if (
      activeValue !== value ||
      !lastWritten ||
      style.getPropertyValue(property) !== lastWritten.value ||
      style.getPropertyPriority(property) !== lastWritten.priority
    ) {
      style.setProperty(property, value);
      this.hostStyleOverrides.set(property, value);
      this.hostStyleLastWritten.set(property, {
        value: style.getPropertyValue(property),
        priority: style.getPropertyPriority(property),
      });
      this.syncHostStyleOwnership();
    }
  }

  private applyHostAspectRatio(value: string | null): void {
    const style = this.elementRef.nativeElement.style;
    if (value === null) {
      if (style.getPropertyValue(HOST_ASPECT_RATIO_CUSTOM_PROPERTY)) {
        style.removeProperty(HOST_ASPECT_RATIO_CUSTOM_PROPERTY);
      }
      return;
    }
    if (style.getPropertyValue(HOST_ASPECT_RATIO_CUSTOM_PROPERTY) !== value) {
      style.setProperty(HOST_ASPECT_RATIO_CUSTOM_PROPERTY, value);
    }
  }
}

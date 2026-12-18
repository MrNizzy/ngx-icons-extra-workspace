import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Observable, Subscriber, of, timer } from 'rxjs';
import { retry, shareReplay, tap } from 'rxjs/operators';

export interface IconRequestOptions {
  width?: string | number;
  height?: string | number;
  color?: string;
  flip?: 'horizontal' | 'vertical' | 'horizontal,vertical';
  rotate?: string | number;
  box?: boolean;
}

interface IconifyIconData {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  hidden?: boolean;
}

interface IconifyAlias {
  parent: string;
  hFlip?: boolean;
  vFlip?: boolean;
  rotate?: number;
}

interface IconifySetResponse {
  prefix: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  icons: Record<string, IconifyIconData>;
  aliases?: Record<string, IconifyAlias>;
}

interface ResolvedTransform {
  hFlip: boolean;
  vFlip: boolean;
  rotate: number;
}

interface ResolvedIcon extends Required<Pick<IconifyIconData, 'body' | 'width' | 'height' | 'left' | 'top'>> {
  transforms: ResolvedTransform[];
}

interface IconRequestWaiter {
  options: IconRequestOptions;
  subscriber: Subscriber<SafeHtml>;
}

interface IconBatch {
  waitersByName: Map<string, IconRequestWaiter[]>;
}

const BATCH_WINDOW_MS = 50;
const MAX_BATCH_URL_LENGTH = 1800;
const MAX_RETRIES = 3;
const RETRY_AFTER_CAP_MS = 30000;

@Injectable({
  providedIn: 'root',
})
export class IconifyService {
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);

  private readonly cache = new Map<string, SafeHtml>();
  private readonly pending = new Map<string, Observable<SafeHtml>>();
  private readonly iconDataCache = new Map<string, ResolvedIcon>();
  private readonly batches = new Map<string, IconBatch>();

  loadIcon(
    collection: string,
    icon: string,
    options: IconRequestOptions = {},
  ): Observable<SafeHtml> {
    const key = this.buildCacheKey(collection, icon, options);

    const cachedIcon = this.cache.get(key);
    if (cachedIcon) {
      return of(cachedIcon);
    }

    const pendingRequest = this.pending.get(key);
    if (pendingRequest) {
      return pendingRequest;
    }

    const request$ = new Observable<SafeHtml>((subscriber) => {
      this.requestIcon(collection, icon, { options: { ...options }, subscriber });
    }).pipe(
      tap({
        next: (safeSvg) => {
          this.cache.set(key, safeSvg);
          this.pending.delete(key);
        },
        // Evict failed requests so a later call can retry instead of
        // replaying the same cached error forever.
        error: () => this.pending.delete(key),
      }),
      shareReplay(1),
    );

    this.pending.set(key, request$);
    return request$;
  }

  private requestIcon(collection: string, icon: string, waiter: IconRequestWaiter): void {
    const dataKey = `${collection}:${icon}`;
    const cachedData = this.iconDataCache.get(dataKey);
    if (cachedData) {
      waiter.subscriber.next(this.buildSafeSvg(cachedData, waiter.options));
      waiter.subscriber.complete();
      return;
    }

    let batch = this.batches.get(collection);
    if (!batch) {
      batch = { waitersByName: new Map() };
      this.batches.set(collection, batch);
      setTimeout(() => this.flushBatch(collection), BATCH_WINDOW_MS);
    }

    const waiters = batch.waitersByName.get(icon) ?? [];
    waiters.push(waiter);
    batch.waitersByName.set(icon, waiters);
  }

  private flushBatch(collection: string): void {
    const batch = this.batches.get(collection);
    if (!batch) {
      return;
    }
    this.batches.delete(collection);

    for (const chunk of this.chunkIconNames(collection, [...batch.waitersByName.keys()])) {
      this.fetchIconBatch(collection, chunk, batch);
    }
  }

  private chunkIconNames(collection: string, names: string[]): string[][] {
    const baseLength = `https://api.iconify.design/${collection}.json?icons=`.length;
    const chunks: string[][] = [];
    let current: string[] = [];
    let currentLength = baseLength;

    for (const name of names) {
      const addedLength = name.length + (current.length ? 1 : 0);
      if (current.length && currentLength + addedLength > MAX_BATCH_URL_LENGTH) {
        chunks.push(current);
        current = [name];
        currentLength = baseLength + name.length;
      } else {
        current.push(name);
        currentLength += addedLength;
      }
    }
    if (current.length) {
      chunks.push(current);
    }
    return chunks;
  }

  private fetchIconBatch(collection: string, names: string[], batch: IconBatch): void {
    const params = new HttpParams().set('icons', names.join(','));
    this.http
      .get<IconifySetResponse>(`https://api.iconify.design/${collection}.json`, { params })
      .pipe(
        retry({
          count: MAX_RETRIES,
          delay: (error, retryCount) => {
            if (!this.isRetryable(error)) {
              throw error;
            }
            return timer(this.retryDelayMs(error, retryCount));
          },
        }),
      )
      .subscribe({
        next: (response) => {
          for (const name of names) {
            const waiters = batch.waitersByName.get(name) ?? [];
            const resolved = this.resolveIcon(name, response);
            if (!resolved) {
              const notFound = new HttpErrorResponse({
                status: 404,
                statusText: 'Not Found',
                url: `https://api.iconify.design/${collection}/${name}.svg`,
              });
              waiters.forEach((waiter) => waiter.subscriber.error(notFound));
              continue;
            }
            this.iconDataCache.set(`${collection}:${name}`, resolved);
            waiters.forEach((waiter) => {
              waiter.subscriber.next(this.buildSafeSvg(resolved, waiter.options));
              waiter.subscriber.complete();
            });
          }
        },
        error: (error: unknown) => {
          for (const name of names) {
            (batch.waitersByName.get(name) ?? []).forEach((waiter) =>
              waiter.subscriber.error(error),
            );
          }
        },
      });
  }

  private resolveIcon(
    name: string,
    response: IconifySetResponse,
    seen = new Set<string>(),
  ): ResolvedIcon | null {
    if (seen.has(name)) {
      return null;
    }
    seen.add(name);

    const direct = response.icons?.[name];
    if (direct && !direct.hidden) {
      return {
        body: direct.body,
        width: direct.width ?? response.width ?? 24,
        height: direct.height ?? response.height ?? 24,
        left: direct.left ?? response.left ?? 0,
        top: direct.top ?? response.top ?? 0,
        transforms: [],
      };
    }

    const alias = response.aliases?.[name];
    if (alias) {
      const parent = this.resolveIcon(alias.parent, response, seen);
      if (parent) {
        return {
          ...parent,
          transforms: [
            ...parent.transforms,
            {
              hFlip: alias.hFlip ?? false,
              vFlip: alias.vFlip ?? false,
              rotate: (alias.rotate ?? 0) * 90,
            },
          ],
        };
      }
    }

    return null;
  }

  private buildSafeSvg(resolved: ResolvedIcon, options: IconRequestOptions): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(this.buildSvg(resolved, options));
  }

  private buildSvg(resolved: ResolvedIcon, options: IconRequestOptions): string {
    let body = resolved.body;
    if (options.color) {
      body = body.split('currentColor').join(escapeAttribute(options.color));
    }

    const userTransform: ResolvedTransform = {
      hFlip: options.flip?.includes('horizontal') ?? false,
      vFlip: options.flip?.includes('vertical') ?? false,
      rotate: parseRotate(options.rotate),
    };

    let content = options.box
      ? `<rect x="${resolved.left}" y="${resolved.top}" width="${resolved.width}" height="${resolved.height}" fill="none"/>${body}`
      : body;

    for (const transform of [...resolved.transforms, userTransform]) {
      content = wrapWithTransform(content, transform, resolved);
    }

    const { width, height } = resolveOutputDimensions(resolved, options, userTransform.rotate);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${resolved.left} ${resolved.top} ${resolved.width} ${resolved.height}">${content}</svg>`;
  }

  private isRetryable(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) {
      return false;
    }
    return error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;
  }

  private retryDelayMs(error: unknown, retryCount: number): number {
    const backoff = 250 * 2 ** (retryCount - 1);
    if (error instanceof HttpErrorResponse) {
      const retryAfter = Number(error.headers?.get('Retry-After'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        return Math.max(backoff, Math.min(retryAfter * 1000, RETRY_AFTER_CAP_MS));
      }
    }
    return backoff;
  }

  private buildCacheKey(collection: string, icon: string, options: IconRequestOptions): string {
    const params = Object.entries(options)
      .filter(([, value]) => !!value)
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
    return `${collection}:${icon}:${params}`;
  }
}

function parseRotate(value: string | number | undefined): number {
  if (value === undefined) {
    return 0;
  }
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapWithTransform(
  content: string,
  transform: ResolvedTransform,
  resolved: Pick<ResolvedIcon, 'left' | 'top' | 'width' | 'height'>,
): string {
  const parts: string[] = [];
  if (transform.hFlip) {
    parts.push(`translate(${resolved.left * 2 + resolved.width} 0) scale(-1 1)`);
  }
  if (transform.vFlip) {
    parts.push(`translate(0 ${resolved.top * 2 + resolved.height}) scale(1 -1)`);
  }
  if (transform.rotate) {
    const cx = resolved.left + resolved.width / 2;
    const cy = resolved.top + resolved.height / 2;
    parts.push(`rotate(${transform.rotate} ${formatNumber(cx)} ${formatNumber(cy)})`);
  }
  return parts.length ? `<g transform="${parts.join(' ')}">${content}</g>` : content;
}

function parseDimension(value: string | number | undefined, autoValue: number): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string' && (value === 'auto' || value === 'unset' || value === 'none')) {
    return value === 'auto' ? autoValue : undefined;
  }
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function resolveOutputDimensions(
  resolved: ResolvedIcon,
  options: IconRequestOptions,
  userRotate: number,
): { width: string; height: string } {
  const quarterTurn = ((userRotate % 180) + 180) % 180 === 90;
  const effectiveWidth = quarterTurn ? resolved.height : resolved.width;
  const effectiveHeight = quarterTurn ? resolved.width : resolved.height;

  const width = parseDimension(options.width, effectiveWidth);
  const height = parseDimension(options.height, effectiveHeight);

  if (width === undefined && height === undefined) {
    return { width: '1em', height: '1em' };
  }
  if (width !== undefined && height !== undefined) {
    return { width: formatNumber(width), height: formatNumber(height) };
  }
  if (width !== undefined) {
    return {
      width: formatNumber(width),
      height: formatNumber((width * effectiveHeight) / effectiveWidth),
    };
  }
  return {
    width: formatNumber(((height as number) * effectiveWidth) / effectiveHeight),
    height: formatNumber(height as number),
  };
}

function formatNumber(value: number): string {
  return Number(value.toFixed(3)).toString();
}

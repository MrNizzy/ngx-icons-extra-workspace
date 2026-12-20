import { isPlatformServer } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import {
  inject,
  Injectable,
  makeStateKey,
  PendingTasks,
  PLATFORM_ID,
  TransferState,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Observable, Subscriber, Subscription, TimeoutError, timer } from 'rxjs';
import { timeout } from 'rxjs/operators';
import {
  isUnsetDimensionKeyword,
  normalizeCssColor,
  normalizeCssDimension,
} from './css-validation';
import {
  sanitizeSvgContent,
  sanitizeSvgRootStyle,
} from './svg-sanitizer';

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
  hFlip?: boolean;
  vFlip?: boolean;
  rotate?: number;
  hidden?: boolean;
}

interface IconifyAlias {
  parent: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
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

interface ResolvedIcon
  extends Required<Pick<IconifyIconData, 'body' | 'width' | 'height' | 'left' | 'top'>> {
  rootStyle: string;
  transform: ResolvedTransform;
}

interface IconRequestWaiter {
  options: IconRequestOptions;
  subscriber: Subscriber<SafeHtml>;
}

interface PendingIconRequest {
  waiters: IconRequestWaiter[];
  releaseTask: () => void;
  cleanupTimer: Subscription | null;
}

interface PendingBatch {
  icons: Set<string>;
  timer: Subscription | null;
}

interface BatchTask {
  collection: string;
  remainingNames: Set<string>;
  retryCount: number;
  notBefore: number;
  state: 'queued' | 'active' | 'done';
  httpSubscription: Subscription | null;
}

interface SvgBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface TransformedContent {
  content: string;
  box: SvgBox;
}

interface IconResolutionResult {
  resolved: ResolvedIcon | null;
  failed: boolean;
  error: unknown;
}

const ICONIFY_API_BASE_URL = 'https://api.iconify.design';
const BATCH_WINDOW_MS = 50;
const PENDING_WAITER_GRACE_MS = 0;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_CONCURRENT_BATCH_REQUESTS = 4;
const MAX_BATCH_URL_LENGTH = 1800;
const MAX_RETRIES = 3;
const RETRY_AFTER_CAP_MS = 30000;
const BASE_RETRY_BACKOFF_MS = 250;
const RATE_LIMIT_BACKOFF_BASE_MS = 2000;
const RETRY_JITTER_RATIO = 0.25;
const DEFAULT_ICON_SIZE = 16;
const MAX_RESULT_CACHE_ENTRIES = 500;
const MAX_ICON_DATA_CACHE_ENTRIES = 500;
const MAX_TRANSFERRED_ICON_DATA_BYTES = 128 * 1024;
const TRANSFERRED_ICON_DATA_STATE_KEY = makeStateKey<Record<string, ResolvedIcon>>(
  'ngx-icons-extra.icon-data',
);
const COLLECTION_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ICON_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PAINT_COLOR_PROPERTIES: ReadonlySet<string> = new Set([
  'fill',
  'stroke',
  'color',
  'stop-color',
  'flood-color',
  'lighting-color',
  'solid-color',
]);
const SMIL_COLOR_ANIMATION_TAGS: ReadonlySet<string> = new Set([
  'animate',
  'animatecolor',
  'set',
]);
const SMIL_COLOR_VALUE_ATTRIBUTES: ReadonlySet<string> = new Set([
  'from',
  'to',
  'by',
  'values',
]);
const URL_OR_CURRENT_COLOR_PATTERN = /\burl\s*\([^)]*\)|currentcolor/gi;
let svgIdInstanceSeed = 0;

function createSvgIdPrefix(): string {
  svgIdInstanceSeed += 1;
  const seedSuffix = svgIdInstanceSeed.toString(36);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    const token = cryptoApi.randomUUID().replace(/-/g, '').slice(0, 12);
    return `ngx-icon-${token}${seedSuffix}-`;
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const values = new Uint32Array(2);
    cryptoApi.getRandomValues(values);
    const token = Array.from(values, (value) =>
      value.toString(16).padStart(8, '0'),
    ).join('');
    return `ngx-icon-${token}${seedSuffix}-`;
  }
  const randomPart = `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  const token = (randomPart + seedSuffix)
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 16)
    .padEnd(12, '0');
  return `ngx-icon-${token}-`;
}

@Injectable({
  providedIn: 'root',
})
export class IconifyService {
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly pendingTasks = inject(PendingTasks, { optional: true });
  private readonly transferState = inject(TransferState, { optional: true });
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));

  private readonly cache = new Map<string, string>();
  private readonly iconDataCache = new Map<string, ResolvedIcon>();
  private readonly pendingIcons = new Map<string, PendingIconRequest>();
  private readonly batches = new Map<string, PendingBatch>();
  private readonly batchQueue: BatchTask[] = [];
  private readonly batchTasks = new Set<BatchTask>();
  private activeBatchRequestCount = 0;
  private cooldownUntil = 0;
  private schedulerTimer: Subscription | null = null;
  private schedulerWakeAt = Number.POSITIVE_INFINITY;
  private draining = false;
  private readonly svgIdPrefix = createSvgIdPrefix();
  private nextSvgId = 0;
  private transferredIconDataDirty = false;

  constructor() {
    if (!this.isServer) {
      this.restoreTransferredIconData();
    }
  }

  private restoreTransferredIconData(): void {
    const transferState = this.transferState;
    if (!transferState) {
      return;
    }
    const transferred = transferState.get(TRANSFERRED_ICON_DATA_STATE_KEY, null);
    if (!isRecord(transferred)) {
      return;
    }
    for (const [key, value] of Object.entries(transferred)) {
      const resolved = parseTransferredResolvedIcon(value);
      if (resolved === null) {
        continue;
      }
      setCached(this.iconDataCache, key, resolved, MAX_ICON_DATA_CACHE_ENTRIES);
    }
  }

  private persistTransferredIconData(): void {
    if (!this.transferredIconDataDirty) {
      return;
    }
    this.transferredIconDataDirty = false;
    const transferState = this.transferState;
    if (!this.isServer || !transferState) {
      return;
    }
    transferState.set(
      TRANSFERRED_ICON_DATA_STATE_KEY,
      buildBoundedTransferredIconData(
        this.iconDataCache,
        MAX_TRANSFERRED_ICON_DATA_BYTES,
      ),
    );
  }

  loadIcon(
    collection: string,
    icon: string,
    options: IconRequestOptions = {},
  ): Observable<SafeHtml> {
    if (typeof collection !== 'string' || !COLLECTION_NAME_PATTERN.test(collection)) {
      return invalidInputError(`Invalid Iconify collection name: ${String(collection)}`);
    }
    if (typeof icon !== 'string' || !ICON_NAME_PATTERN.test(icon)) {
      return invalidInputError(`Invalid Iconify icon name: ${String(icon)}`);
    }

    const requestOptions = { ...options };
    const key = this.buildCacheKey(collection, icon, requestOptions);

    const cachedIcon = getCached(this.cache, key);
    if (cachedIcon !== undefined) {
      return new Observable<SafeHtml>((subscriber) => {
        subscriber.next(this.buildSafeSvg(cachedIcon));
        subscriber.complete();
      });
    }

    return new Observable<SafeHtml>((subscriber) => {
      const dataKey = dataKeyOf(collection, icon);
      const cachedData = getCached(this.iconDataCache, dataKey);
      if (cachedData) {
        const svgTemplate = this.buildSvg(cachedData, requestOptions);
        setCached(this.cache, key, svgTemplate, MAX_RESULT_CACHE_ENTRIES);
        const safeSvg = this.buildSafeSvg(svgTemplate);
        subscriber.next(safeSvg);
        subscriber.complete();
        return;
      }

      const waiter: IconRequestWaiter = {
        options: requestOptions,
        subscriber,
      };
      const pending = this.pendingIcons.get(dataKey);
      if (pending) {
        pending.cleanupTimer?.unsubscribe();
        pending.cleanupTimer = null;
        pending.waiters.push(waiter);
      } else {
        this.pendingIcons.set(dataKey, {
          waiters: [waiter],
          releaseTask: this.registerPendingTask(),
          cleanupTimer: null,
        });
        this.queueIconRequest(collection, icon);
      }

      return () => this.removeWaiter(collection, icon, dataKey, waiter);
    });
  }

  private registerPendingTask(): () => void {
    const pendingTasks = this.pendingTasks;
    if (!this.isServer || !pendingTasks) {
      return () => undefined;
    }
    const cleanup = pendingTasks.add();
    let released = false;
    return () => {
      if (released) {
        return;
      }
      released = true;
      cleanup();
    };
  }

  private removeWaiter(
    collection: string,
    icon: string,
    dataKey: string,
    waiter: IconRequestWaiter,
  ): void {
    const pending = this.pendingIcons.get(dataKey);
    if (!pending) {
      return;
    }
    const index = pending.waiters.indexOf(waiter);
    if (index >= 0) {
      pending.waiters.splice(index, 1);
    }
    if (pending.waiters.length > 0) {
      return;
    }
    pending.cleanupTimer?.unsubscribe();
    pending.cleanupTimer = timer(PENDING_WAITER_GRACE_MS).subscribe(() => {
      const current = this.pendingIcons.get(dataKey);
      if (current !== pending || pending.waiters.length > 0) {
        return;
      }
      pending.cleanupTimer = null;
      this.clearPendingIcon(dataKey);
      this.removeIconFromQueues(collection, icon);
    });
  }

  private detachPendingIcon(dataKey: string): PendingIconRequest | undefined {
    const pending = this.pendingIcons.get(dataKey);
    if (!pending) {
      return undefined;
    }
    this.pendingIcons.delete(dataKey);
    pending.cleanupTimer?.unsubscribe();
    pending.cleanupTimer = null;
    return pending;
  }

  private clearPendingIcon(dataKey: string): PendingIconRequest | undefined {
    const pending = this.detachPendingIcon(dataKey);
    pending?.releaseTask();
    return pending;
  }

  private queueIconRequest(collection: string, icon: string): void {
    let batch = this.batches.get(collection);
    if (!batch) {
      batch = {
        icons: new Set<string>(),
        timer: null,
      };
      this.batches.set(collection, batch);
      const queuedBatch = batch;
      batch.timer = timer(BATCH_WINDOW_MS).subscribe(() => {
        queuedBatch.timer = null;
        this.flushBatch(collection);
      });
    }
    batch.icons.add(icon);
  }

  private flushBatch(collection: string): void {
    const batch = this.batches.get(collection);
    if (!batch) {
      return;
    }
    batch.timer?.unsubscribe();
    batch.timer = null;
    this.batches.delete(collection);

    for (const chunk of this.chunkIconNames(collection, [...batch.icons])) {
      const task: BatchTask = {
        collection,
        remainingNames: new Set(chunk),
        retryCount: 0,
        notBefore: 0,
        state: 'queued',
        httpSubscription: null,
      };
      this.batchTasks.add(task);
      this.batchQueue.push(task);
    }
    this.drainBatchQueue();
  }

  private removeIconFromQueues(collection: string, icon: string): void {
    const batch = this.batches.get(collection);
    if (batch) {
      batch.icons.delete(icon);
      if (batch.icons.size === 0) {
        batch.timer?.unsubscribe();
        batch.timer = null;
        this.batches.delete(collection);
      }
    }

    for (const task of [...this.batchTasks]) {
      if (task.collection !== collection || !task.remainingNames.delete(icon)) {
        continue;
      }
      if (task.remainingNames.size === 0) {
        this.cancelTask(task);
      }
    }
  }

  private chunkIconNames(collection: string, names: string[]): string[][] {
    const baseLength = `${collectionUrl(collection)}?icons=`.length;
    const chunks: string[][] = [];
    let current: string[] = [];
    let currentLength = baseLength;

    for (const name of names) {
      const encodedLength = encodeURIComponent(name).length;
      const addedLength = encodedLength + (current.length ? 3 : 0);
      if (current.length && currentLength + addedLength > MAX_BATCH_URL_LENGTH) {
        chunks.push(current);
        current = [name];
        currentLength = baseLength + encodedLength;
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

  private drainBatchQueue(): void {
    if (this.draining) {
      return;
    }
    this.draining = true;
    try {
      if (this.batchQueue.length === 0) {
        this.clearSchedulerTimer();
        return;
      }

      const now = Date.now();
      if (now < this.cooldownUntil) {
        this.scheduleSchedulerWakeup(this.cooldownUntil - now);
        return;
      }

      while (this.activeBatchRequestCount < MAX_CONCURRENT_BATCH_REQUESTS) {
        let nextIndex = -1;
        let earliestNotBefore = Number.POSITIVE_INFINITY;
        for (let index = 0; index < this.batchQueue.length; index += 1) {
          const task = this.batchQueue[index];
          if (task.notBefore <= now) {
            nextIndex = index;
            break;
          }
          if (task.notBefore < earliestNotBefore) {
            earliestNotBefore = task.notBefore;
          }
        }

        if (nextIndex < 0) {
          if (earliestNotBefore !== Number.POSITIVE_INFINITY) {
            this.scheduleSchedulerWakeup(Math.max(1, earliestNotBefore - now));
          }
          return;
        }

        const [task] = this.batchQueue.splice(nextIndex, 1);
        this.startBatchTask(task);
      }
    } finally {
      this.draining = false;
    }
  }

  private scheduleSchedulerWakeup(delayMs: number): void {
    const delay = Math.max(1, delayMs);
    const wakeAt = Date.now() + delay;
    if (this.schedulerTimer && this.schedulerWakeAt <= wakeAt) {
      return;
    }
    this.schedulerTimer?.unsubscribe();
    this.schedulerWakeAt = wakeAt;
    this.schedulerTimer = timer(delay).subscribe(() => {
      this.schedulerTimer = null;
      this.schedulerWakeAt = Number.POSITIVE_INFINITY;
      this.drainBatchQueue();
    });
  }

  private clearSchedulerTimer(): void {
    this.schedulerTimer?.unsubscribe();
    this.schedulerTimer = null;
    this.schedulerWakeAt = Number.POSITIVE_INFINITY;
  }

  private startBatchTask(task: BatchTask): void {
    if (task.state === 'done') {
      return;
    }
    const names = [...task.remainingNames];
    if (names.length === 0) {
      this.batchTasks.delete(task);
      task.state = 'done';
      return;
    }

    task.state = 'active';
    task.httpSubscription = null;
    this.activeBatchRequestCount += 1;

    const params = new HttpParams().set('icons', names.join(','));
    const subscription = this.http
      .get<unknown>(collectionUrl(task.collection), { params })
      .pipe(timeout(REQUEST_TIMEOUT_MS))
      .subscribe({
        next: (response) => {
          if (task.state !== 'active') {
            return;
          }
          task.state = 'done';
          task.httpSubscription = null;
          this.batchTasks.delete(task);
          this.activeBatchRequestCount = Math.max(0, this.activeBatchRequestCount - 1);
          this.processBatchResponse(task, response);
          this.drainBatchQueue();
        },
        error: (error: unknown) => {
          if (task.state !== 'active') {
            return;
          }
          task.httpSubscription = null;
          this.handleTaskError(task, error);
        },
      });

    if (task.state === 'active') {
      task.httpSubscription = subscription;
    } else {
      subscription.unsubscribe();
    }
  }

  private handleTaskError(task: BatchTask, error: unknown): void {
    this.activeBatchRequestCount = Math.max(0, this.activeBatchRequestCount - 1);

    const retryable = !this.isServer && this.isRetryable(error);
    const isRateLimit = error instanceof HttpErrorResponse && error.status === 429;
    if (retryable) {
      const now = Date.now();
      const delay = this.retryDelayMs(error, task.retryCount + 1);
      if (isRateLimit) {
        this.cooldownUntil = Math.max(this.cooldownUntil, now + delay);
      }
      if (task.retryCount < MAX_RETRIES) {
        task.retryCount += 1;
        task.notBefore = Math.max(now + delay, this.cooldownUntil);
        task.state = 'queued';
        task.httpSubscription = null;
        this.batchQueue.push(task);
        this.drainBatchQueue();
        return;
      }
    }

    task.state = 'done';
    task.httpSubscription = null;
    this.batchTasks.delete(task);
    this.failTaskWaiters(task, error);
    this.drainBatchQueue();
  }

  private cancelTask(task: BatchTask): void {
    const wasActive = task.state === 'active';
    task.state = 'done';
    this.batchTasks.delete(task);
    const queueIndex = this.batchQueue.indexOf(task);
    if (queueIndex >= 0) {
      this.batchQueue.splice(queueIndex, 1);
    }
    const subscription = task.httpSubscription;
    task.httpSubscription = null;
    if (wasActive) {
      this.activeBatchRequestCount = Math.max(0, this.activeBatchRequestCount - 1);
    }
    subscription?.unsubscribe();
    this.drainBatchQueue();
  }

  private processBatchResponse(task: BatchTask, response: unknown): void {
    if (!isIconifySetResponse(response)) {
      this.failTaskWaiters(task, new Error('Invalid Iconify response'));
      return;
    }

    const pendingToRelease: PendingIconRequest[] = [];
    const resolutionMemo = new Map<string, IconResolutionResult>();
    try {
      for (const name of [...task.remainingNames]) {
        const dataKey = dataKeyOf(task.collection, name);
        if (!this.pendingIcons.has(dataKey)) {
          continue;
        }

        let resolved: ResolvedIcon | null = null;
        let resolutionError: unknown = null;
        let resolutionFailed = false;
        try {
          resolved = this.resolveIcon(name, response, new Set<string>(), resolutionMemo);
          if (resolved) {
            this.cacheResolvedIcon(task.collection, name, response, resolutionMemo);
          }
        } catch (error) {
          resolutionFailed = true;
          resolutionError = error;
        }

        const pending = this.detachPendingIcon(dataKey);
        if (!pending) {
          continue;
        }
        pendingToRelease.push(pending);
        if (resolutionFailed) {
          pending.waiters.forEach((waiter) =>
            this.notifyError(waiter, resolutionError),
          );
        } else if (!resolved) {
          const notFound = createNotFoundError(task.collection, name);
          pending.waiters.forEach((waiter) => this.notifyError(waiter, notFound));
        } else {
          pending.waiters.forEach((waiter) =>
            this.deliverIcon(task.collection, name, resolved, waiter),
          );
        }
      }
    } finally {
      try {
        this.persistTransferredIconData();
      } finally {
        for (const pending of pendingToRelease) {
          pending.releaseTask();
        }
      }
    }
  }

  private failTaskWaiters(task: BatchTask, error: unknown): void {
    const pendingToRelease: PendingIconRequest[] = [];
    try {
      for (const name of [...task.remainingNames]) {
        const dataKey = dataKeyOf(task.collection, name);
        const failed = this.detachPendingIcon(dataKey);
        if (!failed) {
          continue;
        }
        pendingToRelease.push(failed);
        failed.waiters.forEach((waiter) => this.notifyError(waiter, error));
      }
    } finally {
      try {
        this.persistTransferredIconData();
      } finally {
        for (const pending of pendingToRelease) {
          pending.releaseTask();
        }
      }
    }
  }

  private notifyError(waiter: IconRequestWaiter, error: unknown): void {
    if (waiter.subscriber.closed) {
      return;
    }
    try {
      waiter.subscriber.error(error);
    } catch {
      // A subscriber error handler must not prevent notifying other waiters.
    }
  }

  private cacheResolvedIcon(
    collection: string,
    name: string,
    response: IconifySetResponse,
    resolutionMemo: ReadonlyMap<string, IconResolutionResult>,
  ): void {
    const seen = new Set<string>();
    let current: string | undefined = name;
    while (typeof current === 'string' && current.length > 0 && !seen.has(current)) {
      seen.add(current);
      const result = resolutionMemo.get(current);
      if (!result || result.failed || !result.resolved) {
        return;
      }
      setCached(
        this.iconDataCache,
        dataKeyOf(collection, current),
        result.resolved,
        MAX_ICON_DATA_CACHE_ENTRIES,
      );
      this.transferredIconDataDirty = true;

      const alias = ownRecordValue(response.aliases, current);
      const parent = alias ? alias['parent'] : undefined;
      current = typeof parent === 'string' ? parent : undefined;
    }
  }

  private deliverIcon(
    collection: string,
    name: string,
    resolved: ResolvedIcon,
    waiter: IconRequestWaiter,
  ): void {
    if (waiter.subscriber.closed) {
      return;
    }
    try {
      const svgTemplate = this.buildSvg(resolved, waiter.options);
      setCached(
        this.cache,
        this.buildCacheKey(collection, name, waiter.options),
        svgTemplate,
        MAX_RESULT_CACHE_ENTRIES,
      );
      const safeSvg = this.buildSafeSvg(svgTemplate);
      waiter.subscriber.next(safeSvg);
      waiter.subscriber.complete();
    } catch (error) {
      this.notifyError(waiter, error);
    }
  }

  private resolveIcon(
    name: string,
    response: IconifySetResponse,
    seen = new Set<string>(),
    memo?: Map<string, IconResolutionResult>,
  ): ResolvedIcon | null {
    if (seen.has(name)) {
      return null;
    }
    const memoized = memo?.get(name);
    if (memoized) {
      if (memoized.failed) {
        throw memoized.error;
      }
      return memoized.resolved;
    }
    if (!isRecord(response) || !isRecord(response.icons)) {
      return null;
    }
    seen.add(name);

    try {
      let resolved: ResolvedIcon | null = null;
      const direct = ownRecordValue(response.icons, name);
      if (direct !== undefined) {
        resolved = resolveDirectIcon(direct, response);
      } else {
        const alias = ownRecordValue(response.aliases, name);
        if (alias !== undefined) {
          const parentName = alias['parent'];
          if (
            typeof parentName === 'string' &&
            parentName &&
            ICON_NAME_PATTERN.test(parentName)
          ) {
            const parent = this.resolveIcon(parentName, response, seen, memo);
            if (parent) {
              resolved = resolveAliasIcon(alias, parent);
            }
          }
        }
      }
      memo?.set(name, { resolved, failed: false, error: null });
      return resolved;
    } catch (error) {
      memo?.set(name, { resolved: null, failed: true, error });
      throw error;
    }
  }

  private buildSafeSvg(svgTemplate: string): SafeHtml {
    this.nextSvgId += 1;
    return this.sanitizer.bypassSecurityTrustHtml(
      replaceSvgIds(svgTemplate, `${this.svgIdPrefix}${this.nextSvgId}-`),
    );
  }

  private buildSvg(resolved: ResolvedIcon, options: IconRequestOptions): string {
    let body = resolved.body;
    let rootStyle = resolved.rootStyle;
    const color = normalizeCssColor(options.color);
    if (color !== null) {
      body = replacePaintCurrentColor(body, escapeAttribute(color));
      rootStyle = replaceCurrentColorInStyle(rootStyle, color);
    }

    const userTransform: ResolvedTransform = {
      hFlip: options.flip?.includes('horizontal') ?? false,
      vFlip: options.flip?.includes('vertical') ?? false,
      rotate: parseRotate(options.rotate),
    };

    // Iconify applies the resolved icon/alias transform as an inner stage,
    // then wraps the result with the user customisations as an outer stage.
    const inner = applyTransform(body, resolved.transform, resolved);
    const transformed = applyTransform(inner.content, userTransform, inner.box);
    const { width, height } = resolveOutputDimensions(transformed.box, options);
    const boxRect = options.box
      ? `<rect x="${formatNumber(transformed.box.left)}" y="${formatNumber(transformed.box.top)}" width="${formatNumber(transformed.box.width)}" height="${formatNumber(transformed.box.height)}" fill="rgba(255, 255, 255, 0)"/>`
      : '';
    const attributes = ['xmlns="http://www.w3.org/2000/svg"'];
    if (/xlink:/i.test(transformed.content)) {
      attributes.push('xmlns:xlink="http://www.w3.org/1999/xlink"');
    }
    if (rootStyle) {
      attributes.push(`style="${escapeAttribute(rootStyle)}"`);
    }
    if (color !== null) {
      attributes.push(`color="${escapeAttribute(color)}"`);
    }
    if (width !== undefined) {
      attributes.push(`width="${escapeAttribute(width)}"`);
    }
    if (height !== undefined) {
      attributes.push(`height="${escapeAttribute(height)}"`);
    }
    attributes.push(
      `viewBox="${formatNumber(transformed.box.left)} ${formatNumber(transformed.box.top)} ${formatNumber(transformed.box.width)} ${formatNumber(transformed.box.height)}"`,
    );

    return `<svg ${attributes.join(' ')}>${boxRect}${transformed.content}</svg>`;
  }

  private isRetryable(error: unknown): boolean {
    if (
      error instanceof TimeoutError ||
      (typeof error === 'object' &&
        error !== null &&
        (error as { name?: unknown }).name === 'TimeoutError')
    ) {
      return true;
    }
    if (!(error instanceof HttpErrorResponse)) {
      return false;
    }
    return error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;
  }

  private retryDelayMs(error: unknown, retryCount: number): number {
    const isRateLimit = error instanceof HttpErrorResponse && error.status === 429;
    const retryAfter =
      error instanceof HttpErrorResponse
        ? parseRetryAfter(error.headers?.get('Retry-After'), Date.now())
        : null;
    if (retryAfter !== null) {
      return retryAfter;
    }

    const baseDelay = isRateLimit ? RATE_LIMIT_BACKOFF_BASE_MS : BASE_RETRY_BACKOFF_MS;
    const exponential = baseDelay * 2 ** Math.max(0, retryCount - 1);
    const jitterFactor = 1 + (Math.random() * 2 - 1) * RETRY_JITTER_RATIO;
    return Math.max(1, Math.min(Math.round(exponential * jitterFactor), RETRY_AFTER_CAP_MS));
  }

  private buildCacheKey(collection: string, icon: string, options: IconRequestOptions): string {
    const entries = Object.entries(options)
      .filter(([, value]) => value !== undefined && value !== null)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return JSON.stringify([collection, icon, entries]);
  }
}

function collectionUrl(collection: string): string {
  return `${ICONIFY_API_BASE_URL}/${encodeURIComponent(collection)}.json`;
}

function invalidInputError(message: string): Observable<SafeHtml> {
  return new Observable<SafeHtml>((subscriber) => {
    subscriber.error(new Error(message));
  });
}

function createNotFoundError(collection: string, name: string): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 404,
    statusText: 'Not Found',
    url: `${collectionUrl(collection)}?icons=${encodeURIComponent(name)}`,
  });
}

function dataKeyOf(collection: string, icon: string): string {
  return JSON.stringify([collection, icon]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIconifySetResponse(value: unknown): value is IconifySetResponse {
  if (!isRecord(value) || !isRecord(value['icons'])) {
    return false;
  }
  if (value['aliases'] !== undefined && !isRecord(value['aliases'])) {
    return false;
  }
  return true;
}

function ownRecordValue(
  record: unknown,
  key: string,
): Record<string, unknown> | undefined {
  if (!isRecord(record) || !Object.prototype.hasOwnProperty.call(record, key)) {
    return undefined;
  }
  const value = record[key];
  return isRecord(value) ? value : undefined;
}

function buildBoundedTransferredIconData(
  cache: ReadonlyMap<string, ResolvedIcon>,
  maxBytes: number,
): Record<string, ResolvedIcon> {
  const entries: Record<string, ResolvedIcon> = {};
  let usedBytes = 2; // Enclosing JSON object braces.
  let entryCount = 0;
  for (const [key, value] of [...cache.entries()].reverse()) {
    const entryBytes =
      utf8ByteLength(JSON.stringify(key)) +
      1 +
      utf8ByteLength(JSON.stringify(value)) +
      (entryCount > 0 ? 1 : 0);
    if (usedBytes + entryBytes > maxBytes) {
      continue;
    }
    entries[key] = value;
    usedBytes += entryBytes;
    entryCount += 1;
  }
  return entries;
}

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function parseTransferredResolvedIcon(value: unknown): ResolvedIcon | null {
  if (!isRecord(value)) {
    return null;
  }
  const rawBody = value['body'];
  const width = value['width'];
  const height = value['height'];
  const left = value['left'];
  const top = value['top'];
  const transform = value['transform'];
  if (
    typeof rawBody !== 'string' ||
    !isPositiveFiniteNumber(width) ||
    !isPositiveFiniteNumber(height) ||
    typeof left !== 'number' ||
    !Number.isFinite(left) ||
    typeof top !== 'number' ||
    !Number.isFinite(top) ||
    !isRecord(transform) ||
    typeof transform['hFlip'] !== 'boolean' ||
    typeof transform['vFlip'] !== 'boolean' ||
    typeof transform['rotate'] !== 'number' ||
    !Number.isFinite(transform['rotate'])
  ) {
    return null;
  }
  let body: string;
  try {
    body = sanitizeSvgContent(rawBody).body;
  } catch {
    return null;
  }
  const rawRootStyle = value['rootStyle'];
  let rootStyle = '';
  if (rawRootStyle !== undefined) {
    if (typeof rawRootStyle !== 'string') {
      return null;
    }
    try {
      rootStyle = sanitizeSvgRootStyle(rawRootStyle);
    } catch {
      return null;
    }
  }
  return {
    body,
    rootStyle,
    width,
    height,
    left,
    top,
    transform: {
      hFlip: transform['hFlip'],
      vFlip: transform['vFlip'],
      rotate: normalizeRotation(transform['rotate']),
    },
  };
}

function resolveDirectIcon(data: Record<string, unknown>, response: IconifySetResponse): ResolvedIcon | null {
  const rawBody = data['body'];
  if (typeof rawBody !== 'string') {
    return null;
  }
  const { body, rootStyle } = sanitizeSvgContent(rawBody);
  const width = resolvePositiveDimension(data['width'], response.width);
  const height = resolvePositiveDimension(data['height'], response.height);
  const left = resolveCoordinate(data['left'], response.left);
  const top = resolveCoordinate(data['top'], response.top);
  if (width === null || height === null || left === null || top === null) {
    return null;
  }
  return {
    body,
    rootStyle,
    width,
    height,
    left,
    top,
    transform: {
      hFlip: data['hFlip'] === true,
      vFlip: data['vFlip'] === true,
      rotate: normalizeRotation(finiteNumberOrZero(data['rotate']) * 90),
    },
  };
}

function resolveAliasIcon(alias: Record<string, unknown>, parent: ResolvedIcon): ResolvedIcon | null {
  const width = resolveAliasDimension(alias['width'], parent.width);
  const height = resolveAliasDimension(alias['height'], parent.height);
  const left = resolveAliasCoordinate(alias['left'], parent.left);
  const top = resolveAliasCoordinate(alias['top'], parent.top);
  if (width === null || height === null || left === null || top === null) {
    return null;
  }
  return {
    body: parent.body,
    rootStyle: parent.rootStyle,
    width,
    height,
    left,
    top,
    transform: mergeTransforms(parent.transform, {
      hFlip: alias['hFlip'] === true,
      vFlip: alias['vFlip'] === true,
      rotate: normalizeRotation(finiteNumberOrZero(alias['rotate']) * 90),
    }),
  };
}

function resolvePositiveDimension(primary: unknown, fallback: unknown): number | null {
  if (primary !== undefined && primary !== null) {
    return isPositiveFiniteNumber(primary) ? primary : null;
  }
  if (fallback !== undefined && fallback !== null) {
    return isPositiveFiniteNumber(fallback) ? fallback : null;
  }
  return DEFAULT_ICON_SIZE;
}

function resolveAliasDimension(primary: unknown, fallback: number): number | null {
  if (primary === undefined || primary === null) {
    return fallback;
  }
  return isPositiveFiniteNumber(primary) ? primary : null;
}

function resolveCoordinate(primary: unknown, fallback: unknown): number | null {
  const value = primary !== undefined && primary !== null ? primary : fallback;
  if (value === undefined || value === null) {
    return 0;
  }
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function resolveAliasCoordinate(primary: unknown, fallback: number): number | null {
  if (primary === undefined || primary === null) {
    return fallback;
  }
  return typeof primary === 'number' && Number.isFinite(primary) ? primary : null;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function finiteNumberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function parseRetryAfter(header: string | null, now: number): number | null {
  if (!header) {
    return null;
  }
  const trimmed = header.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds) || seconds <= 0) {
      return null;
    }
    return seconds * 1000;
  }
  const retryAt = Date.parse(trimmed);
  if (!Number.isFinite(retryAt)) {
    return null;
  }
  const delay = retryAt - now;
  return delay > 0 ? delay : null;
}

function getCached<K, V>(cache: Map<K, V>, key: K): V | undefined {
  const value = cache.get(key);
  if (value !== undefined) {
    cache.delete(key);
    cache.set(key, value);
  }
  return value;
}

function setCached<K, V>(cache: Map<K, V>, key: K, value: V, maxEntries: number): void {
  if (cache.has(key)) {
    cache.delete(key);
  }
  cache.set(key, value);
  while (cache.size > maxEntries) {
    const oldest = cache.keys().next();
    if (oldest.done) {
      break;
    }
    cache.delete(oldest.value);
  }
}

function mergeTransforms(a: ResolvedTransform, b: ResolvedTransform): ResolvedTransform {
  return {
    hFlip: a.hFlip !== b.hFlip,
    vFlip: a.vFlip !== b.vFlip,
    rotate: normalizeRotation(a.rotate + b.rotate),
  };
}

function normalizeRotation(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

function applyTransform(
  content: string,
  transform: ResolvedTransform,
  resolved: Pick<ResolvedIcon, 'left' | 'top' | 'width' | 'height'>,
): TransformedContent {
  const box: SvgBox = {
    left: resolved.left,
    top: resolved.top,
    width: resolved.width,
    height: resolved.height,
  };
  const transformations: string[] = [];
  let hFlip = transform.hFlip;
  let vFlip = transform.vFlip;
  let rotation = normalizeRotation(transform.rotate);

  // Iconify applies flips first, then rotation. Two flips are equivalent to a
  // 180 degree rotation.
  if (hFlip && vFlip) {
    rotation = normalizeRotation(rotation + 180);
    hFlip = false;
    vFlip = false;
  } else if (hFlip) {
    transformations.push(
      `translate(${formatNumber(box.width + box.left)} ${formatNumber(-box.top)})`,
      'scale(-1 1)',
    );
    box.left = 0;
    box.top = 0;
  } else if (vFlip) {
    transformations.push(
      `translate(${formatNumber(-box.left)} ${formatNumber(box.height + box.top)})`,
      'scale(1 -1)',
    );
    box.left = 0;
    box.top = 0;
  }

  if (rotation % 90 === 0) {
    const quarterTurns = rotation / 90;
    switch (quarterTurns) {
      case 1: {
        const center = box.height / 2 + box.top;
        transformations.unshift(`rotate(90 ${formatNumber(center)} ${formatNumber(center)})`);
        break;
      }
      case 2: {
        const cx = box.width / 2 + box.left;
        const cy = box.height / 2 + box.top;
        transformations.unshift(`rotate(180 ${formatNumber(cx)} ${formatNumber(cy)})`);
        break;
      }
      case 3: {
        const center = box.width / 2 + box.left;
        transformations.unshift(`rotate(-90 ${formatNumber(center)} ${formatNumber(center)})`);
        break;
      }
    }
    if (quarterTurns % 2 === 1) {
      if (box.left !== box.top) {
        const left = box.left;
        box.left = box.top;
        box.top = left;
      }
      if (box.width !== box.height) {
        const width = box.width;
        box.width = box.height;
        box.height = width;
      }
    }
  } else {
    const radians = (rotation * Math.PI) / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    transformations.unshift(
      `rotate(${formatNumber(rotation)} ${formatNumber(cx)} ${formatNumber(cy)})`,
    );
    const width = box.width * cos + box.height * sin;
    const height = box.width * sin + box.height * cos;
    box.left = cx - width / 2;
    box.top = cy - height / 2;
    box.width = width;
    box.height = height;
  }

  if (transformations.length) {
    content = `<g transform="${transformations.join(' ')}">${content}</g>`;
  }
  return { content, box };
}

function parseNumericRotate(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (Number.isInteger(value) && value >= -3 && value <= 3) {
    return normalizeRotation(value * 90);
  }
  return normalizeRotation(value);
}

function parseRotate(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return parseNumericRotate(value);
  }
  if (typeof value !== 'string') {
    return 0;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }
  if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? parseNumericRotate(numeric) : 0;
  }
  const percentMatch = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))%$/.exec(trimmed);
  if (percentMatch) {
    const percent = Number(percentMatch[1]);
    return Number.isFinite(percent) ? normalizeRotation((percent / 25) * 90) : 0;
  }
  const degreesMatch = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))deg$/i.exec(trimmed);
  if (!degreesMatch) {
    return 0;
  }
  const degrees = Number(degreesMatch[1]);
  return Number.isFinite(degrees) ? normalizeRotation(degrees) : 0;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function rewriteOpeningTagAttributes(
  tag: string,
  transform: (name: string, value: string, quote: '"' | "'") => string | null,
): string {
  let result = '';
  let index = 1;
  while (index < tag.length && /[A-Za-z0-9:_-]/.test(tag[index])) {
    index += 1;
  }
  result += tag.slice(0, index);

  while (index < tag.length) {
    const whitespaceStart = index;
    while (index < tag.length && isSvgWhitespace(tag[index])) {
      index += 1;
    }
    const whitespace = tag.slice(whitespaceStart, index);
    if (index >= tag.length) {
      return result + whitespace;
    }
    if (tag[index] === '>') {
      return `${result}${whitespace}>${tag.slice(index + 1)}`;
    }
    if (tag[index] === '/' && tag[index + 1] === '>') {
      return `${result}${whitespace}/>${tag.slice(index + 2)}`;
    }
    if (!/[A-Za-z_:]/.test(tag[index])) {
      return result + whitespace + tag.slice(index);
    }

    const attributeStart = index;
    index += 1;
    while (index < tag.length && /[A-Za-z0-9:._-]/.test(tag[index])) {
      index += 1;
    }
    const attributeName = tag.slice(attributeStart, index);
    const attributeNameEnd = index;
    while (index < tag.length && isSvgWhitespace(tag[index])) {
      index += 1;
    }
    if (tag[index] !== '=') {
      result += whitespace + tag.slice(attributeStart, attributeNameEnd);
      continue;
    }
    index += 1;
    while (index < tag.length && isSvgWhitespace(tag[index])) {
      index += 1;
    }
    const quote = tag[index];
    if (quote !== '"' && quote !== "'") {
      return result + whitespace + tag.slice(attributeStart);
    }
    const valueStart = index + 1;
    const valueEnd = tag.indexOf(quote, valueStart);
    if (valueEnd === -1) {
      return result + whitespace + tag.slice(attributeStart);
    }
    const value = tag.slice(valueStart, valueEnd);
    const replacedValue = transform(attributeName, value, quote);
    if (replacedValue === null) {
      result += whitespace + tag.slice(attributeStart, valueEnd + 1);
    } else {
      result += whitespace + tag.slice(attributeStart, valueStart) + replacedValue + quote;
    }
    index = valueEnd + 1;
  }
  return result;
}

function isSvgWhitespace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r';
}

function replacePaintCurrentColor(body: string, escapedColor: string): string {
  return body.replace(/<[A-Za-z][^>]*>/g, (tag) => {
    const recolorsSmil = isSmilColorAnimationTarget(tag);
    return rewriteOpeningTagAttributes(tag, (name, value) => {
      const normalizedName = name.toLowerCase();
      if (PAINT_COLOR_PROPERTIES.has(normalizedName)) {
        const replaced = replaceCurrentColorKeyword(value, escapedColor);
        return replaced === value ? null : replaced;
      }
      if (normalizedName === 'style') {
        const replaced = replaceCurrentColorInStyle(value, escapedColor);
        return replaced === value ? null : replaced;
      }
      if (recolorsSmil && SMIL_COLOR_VALUE_ATTRIBUTES.has(normalizedName)) {
        const replaced = replaceCurrentColorKeyword(value, escapedColor);
        return replaced === value ? null : replaced;
      }
      return null;
    });
  });
}

function isSmilColorAnimationTarget(tag: string): boolean {
  const tagNameMatch = /^<([A-Za-z][A-Za-z0-9:_-]*)/.exec(tag);
  if (
    !tagNameMatch ||
    !SMIL_COLOR_ANIMATION_TAGS.has(tagNameMatch[1].toLowerCase())
  ) {
    return false;
  }
  let hasAttributeName = false;
  let attributeName = '';
  rewriteOpeningTagAttributes(tag, (name, value) => {
    if (!hasAttributeName && name.toLowerCase() === 'attributename') {
      hasAttributeName = true;
      attributeName = value;
    }
    return null;
  });
  return (
    hasAttributeName &&
    PAINT_COLOR_PROPERTIES.has(attributeName.trim().toLowerCase())
  );
}

function replaceCurrentColorInStyle(style: string, escapedColor: string): string {
  return style
    .split(';')
    .map((segment) => {
      const colonIndex = segment.indexOf(':');
      if (colonIndex <= 0) {
        return segment;
      }
      const property = segment.slice(0, colonIndex).trim().toLowerCase();
      if (!PAINT_COLOR_PROPERTIES.has(property)) {
        return segment;
      }
      const propertyValue = segment.slice(colonIndex + 1);
      const replaced = replaceCurrentColorKeyword(propertyValue, escapedColor);
      return replaced === propertyValue
        ? segment
        : `${segment.slice(0, colonIndex + 1)}${replaced}`;
    })
    .join(';');
}

function replaceCurrentColorKeyword(value: string, replacement: string): string {
  return value.replace(URL_OR_CURRENT_COLOR_PATTERN, (match, offset: number, whole: string) => {
    if (match.toLowerCase().startsWith('url')) {
      return match;
    }
    const before = offset > 0 ? whole[offset - 1] : '';
    const after = offset + match.length < whole.length ? whole[offset + match.length] : '';
    if (
      /[A-Za-z0-9_#-]/.test(before) ||
      /[A-Za-z0-9_#-]/.test(after)
    ) {
      return match;
    }
    return replacement;
  });
}

function rewriteUrlReferences(value: string, replacements: ReadonlyMap<string, string>): string {
  return value.replace(
    /(url)\((\s*)(['"]?)#([A-Za-z0-9_.:-]+)\3(\s*)\)/gi,
    (whole, fn: string, leadingWhitespace: string, quote: string, id: string, trailingWhitespace: string) => {
      const mapped = replacements.get(id);
      if (mapped === undefined) {
        return whole;
      }
      return `${fn}(${leadingWhitespace}${quote}#${mapped}${quote}${trailingWhitespace})`;
    },
  );
}

function rewriteTimingReferences(
  value: string,
  replacements: ReadonlyMap<string, string>,
): string {
  return value
    .split(';')
    .map((segment) => {
      const leadingMatch = /^\s*/.exec(segment);
      const leading = leadingMatch ? leadingMatch[0] : '';
      const rest = segment.slice(leading.length);
      let matchedId: string | null = null;
      for (const id of replacements.keys()) {
        if (!rest.startsWith(id)) {
          continue;
        }
        const nextChar = rest.charAt(id.length);
        if (
          nextChar === '' ||
          nextChar === '.' ||
          nextChar === '+' ||
          nextChar === '-' ||
          isSvgWhitespace(nextChar)
        ) {
          if (matchedId === null || id.length > matchedId.length) {
            matchedId = id;
          }
        }
      }
      if (matchedId === null) {
        return segment;
      }
      return `${leading}${replacements.get(matchedId)}${rest.slice(matchedId.length)}`;
    })
    .join(';');
}

const ARIA_IDREF_ATTRIBUTES: ReadonlySet<string> = new Set([
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
]);

function rewriteIdRefList(
  value: string,
  replacements: ReadonlyMap<string, string>,
): string {
  return value.replace(/[^\s]+/g, (token) => replacements.get(token) ?? token);
}

function replaceSvgIds(markup: string, prefix: string): string {
  const openTagPattern = /<[A-Za-z][^>]*>/g;
  const ids = new Set<string>();
  markup.replace(openTagPattern, (tag) => {
    rewriteOpeningTagAttributes(tag, (name, value) => {
      if (name.toLowerCase() === 'id') {
        ids.add(value);
      }
      return null;
    });
    return tag;
  });
  if (!ids.size) {
    return markup;
  }

  const replacements = new Map<string, string>();
  for (const id of ids) {
    replacements.set(id, `${prefix}${id}`);
  }

  return markup.replace(openTagPattern, (tag) =>
    rewriteOpeningTagAttributes(tag, (name, value, quote) => {
      const normalizedName = name.toLowerCase();
      if (normalizedName === 'id') {
        return replacements.get(value) ?? null;
      }
      if (normalizedName === 'href' || normalizedName === 'xlink:href') {
        const fragment = /^(\s*#)([A-Za-z0-9_.:-]+)(\s*)$/.exec(value);
        if (!fragment) {
          return null;
        }
        const mapped = replacements.get(fragment[2]);
        return mapped === undefined ? null : `${fragment[1]}${mapped}${fragment[3]}`;
      }
      if (normalizedName === 'begin' || normalizedName === 'end') {
        const rewritten = rewriteTimingReferences(value, replacements);
        return rewritten === value ? null : rewritten;
      }
      if (ARIA_IDREF_ATTRIBUTES.has(normalizedName)) {
        const rewritten = rewriteIdRefList(value, replacements);
        return rewritten === value ? null : rewritten;
      }
      const decodedValue = decodeSvgAttributeEntities(value);
      if (decodedValue === null) {
        return null;
      }
      const rewritten = rewriteUrlReferences(decodedValue, replacements);
      return rewritten === decodedValue
        ? null
        : escapeAttributeForQuote(rewritten, quote);
    }),
  );
}

function escapeAttributeForQuote(value: string, quote: '"' | "'"): string {
  const escaped = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return quote === "'"
    ? escaped.replace(/'/g, '&#39;')
    : escaped.replace(/"/g, '&quot;');
}

const SVG_ATTRIBUTE_ENTITY_PATTERN =
  /&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g;

function decodeSvgAttributeEntities(value: string): string | null {
  if (!value.includes('&')) {
    return value;
  }

  const remaining = value.replace(SVG_ATTRIBUTE_ENTITY_PATTERN, '');
  if (remaining.includes('&')) {
    return null;
  }

  let invalid = false;
  const decoded = value.replace(SVG_ATTRIBUTE_ENTITY_PATTERN, (entity: string) => {
    switch (entity) {
      case '&amp;':
        return '&';
      case '&lt;':
        return '<';
      case '&gt;':
        return '>';
      case '&quot;':
        return '"';
      case '&apos;':
        return "'";
      default:
        break;
    }
    const isHex = entity[2] === 'x' || entity[2] === 'X';
    const codePoint = Number.parseInt(
      entity.slice(isHex ? 3 : 2, -1),
      isHex ? 16 : 10,
    );
    if (
      !Number.isInteger(codePoint) ||
      codePoint < 0 ||
      codePoint > 0x10ffff ||
      (codePoint >= 0xd800 && codePoint <= 0xdfff)
    ) {
      invalid = true;
      return '';
    }
    return String.fromCodePoint(codePoint);
  });

  return invalid ? null : decoded;
}

const SIMPLE_CSS_LENGTH_PATTERN = /^((?:\d+(?:\.\d+)?|\.\d+))([a-zA-Z%]*)$/;
const DIMENSION_KEYWORD_PATTERN = /^(?:auto|unset|undefined|none)$/i;

function calculateSize(size: string, ratio: number, precision?: number): string;
function calculateSize(size: number, ratio: number, precision?: number): number;
function calculateSize(
  size: string | number,
  ratio: number,
  precision?: number,
): string | number;
function calculateSize(
  size: string | number,
  ratio: number,
  precision = 100,
): string | number {
  if (ratio === 1) {
    return size;
  }
  if (typeof size === 'number') {
    return Math.ceil(size * ratio * precision) / precision;
  }

  const trimmed = size.trim();
  const lengthMatch = SIMPLE_CSS_LENGTH_PATTERN.exec(trimmed);
  if (lengthMatch) {
    const value = Math.ceil(Number(lengthMatch[1]) * ratio * precision) / precision;
    return `${value}${lengthMatch[2]}`;
  }
  if (!trimmed || DIMENSION_KEYWORD_PATTERN.test(trimmed)) {
    return size;
  }
  return `calc((${trimmed}) * ${formatNumber(ratio)})`;
}

function formatSize(value: string | number): string {
  return typeof value === 'number' ? formatNumber(value) : value;
}

function resolveOutputDimensions(
  box: Pick<SvgBox, 'width' | 'height'>,
  options: IconRequestOptions,
): { width: string | undefined; height: string | undefined } {
  const boxWidth = box.width;
  const boxHeight = box.height;
  const customisationsWidth = normalizeCssDimension(options.width);
  const customisationsHeight = normalizeCssDimension(options.height);

  let width: string | number;
  let height: string | number;
  if (customisationsWidth === null) {
    if (customisationsHeight === null) {
      height = '1em';
      width = calculateSize(height, boxWidth / boxHeight);
    } else if (customisationsHeight === 'auto') {
      width = boxWidth;
      height = boxHeight;
    } else {
      height = customisationsHeight;
      width = calculateSize(height, boxWidth / boxHeight);
    }
  } else if (customisationsWidth === 'auto') {
    width = boxWidth;
    height =
      customisationsHeight === null || customisationsHeight === 'auto'
        ? boxHeight
        : customisationsHeight;
  } else {
    width = customisationsWidth;
    height =
      customisationsHeight === null
        ? calculateSize(width, boxHeight / boxWidth)
        : customisationsHeight === 'auto'
          ? boxHeight
          : customisationsHeight;
  }

  return {
    width: isUnsetDimensionKeyword(width) ? undefined : formatSize(width),
    height: isUnsetDimensionKeyword(height) ? undefined : formatSize(height),
  };
}

function formatNumber(value: number): string {
  return Number(value.toFixed(3)).toString();
}

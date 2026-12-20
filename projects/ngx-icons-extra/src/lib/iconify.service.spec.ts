import { HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { makeStateKey, PendingTasks, PLATFORM_ID, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SafeHtml } from '@angular/platform-browser';
import { IconifyService, IconRequestOptions } from './iconify.service';

function htmlOf(value: SafeHtml): string {
  return String(value);
}

const BATCH_WINDOW_MS = 50;
const REQUEST_TIMEOUT_MS = 15000;
const ICONIFY_URL_PREFIX = 'https://api.iconify.design/';

function tick(ms: number): void {
  jasmine.clock().tick(ms);
}

function flushBatchWindow(): void {
  tick(BATCH_WINDOW_MS);
}

const ALIGN_LEFT_RESPONSE = {
  prefix: 'fa',
  width: 1792,
  height: 1408,
  icons: {
    'align-left': { body: '<path d="Malign"/>' },
  },
};

const RECT_RESPONSE = {
  prefix: 'test',
  width: 24,
  height: 12,
  icons: {
    rect: { body: '<path d="Mrect"/>' },
  },
};

describe('IconifyService', () => {
  let service: IconifyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-01-01T00:00:00.000Z'));
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    service = TestBed.inject(IconifyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jasmine.clock().uninstall();
  });

  it('batches icons from the same collection into a single JSON request', () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));
    service.loadIcon('mdi', 'account').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    const req = httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');
    expect(req.request.params.get('icons')).toBe('home,account');
    req.flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: {
        home: { body: '<path d="Mhome"/>' },
        account: { body: '<path d="Maccount"/>' },
      },
    });

    expect(results.length).toBe(2);
    expect(results[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24">',
    );
    expect(results[0]).toContain('Mhome');
    expect(results[1]).toContain('Maccount');
  });

  it('reuses cached icon data for different options without a new request', () => {
    const first: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => first.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });
    expect(first.length).toBe(1);

    const second: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 32, color: '#ff0000' })
      .subscribe((svg) => second.push(htmlOf(svg)));

    expect(second.length).toBe(1);
    expect(second[0]).toContain('width="32" height="32"');
    expect(second[0]).toContain('fill="#ff0000"');
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
  });

  it('resolves aliases and applies flip and color options locally', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home-alias', { flip: 'vertical', color: '#00ff00' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
      aliases: { 'home-alias': { parent: 'home', hFlip: true } },
    });

    expect(results[0]).toContain(
      '<g transform="translate(0 24) scale(1 -1)">' +
        '<g transform="translate(24 0) scale(-1 1)">' +
        '<path fill="#00ff00" d="Mhome"/></g></g>',
    );
  });

  it('resolves hidden direct icons instead of treating them as missing', () => {
    const results: string[] = [];
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'legacy-home').subscribe({
      next: (svg) => results.push(htmlOf(svg)),
      error: (error) => errors.push(error),
    });

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: {
        'legacy-home': { body: '<path d="Mlegacy"/>', hidden: true },
      },
    });

    expect(errors.length).toBe(0);
    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mlegacy');
  });

  it('preserves CSS units in width and height and scales the counterpart', () => {
    const results: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: '100%' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/fa.json')
      .flush(ALIGN_LEFT_RESPONSE);

    expect(results[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="78.58%" viewBox="0 0 1792 1408">',
    );

    const heightUnits: string[] = [];
    service
      .loadIcon('fa', 'align-left', { height: '1.5em' })
      .subscribe((svg) => heightUnits.push(htmlOf(svg)));
    expect(heightUnits[0]).toContain('width="1.91em" height="1.5em"');

    const explicitUnits: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: '2rem', height: '3em' })
      .subscribe((svg) => explicitUnits.push(htmlOf(svg)));
    expect(explicitUnits[0]).toContain('width="2rem" height="3em"');

    const pixelUnits: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: '24px' })
      .subscribe((svg) => pixelUnits.push(htmlOf(svg)));
    expect(pixelUnits[0]).toContain('width="24px" height="18.86px"');

    const unitless: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 24 })
      .subscribe((svg) => unitless.push(htmlOf(svg)));
    expect(unitless[0]).toContain('width="24" height="18.86"');
  });

  it('treats unitless numeric string dimensions as pixels and scales the counterpart', () => {
    const results: Record<string, string> = {};
    service
      .loadIcon('mdi', 'home', { width: '24', height: '24' })
      .subscribe((svg) => (results['both'] = htmlOf(svg)));
    service
      .loadIcon('mdi', 'home', { width: '24' })
      .subscribe((svg) => (results['width'] = htmlOf(svg)));
    service
      .loadIcon('mdi', 'home', { width: '0', height: '0' })
      .subscribe((svg) => (results['zero'] = htmlOf(svg)));
    service
      .loadIcon('mdi', 'home', { width: '1.5' })
      .subscribe((svg) => (results['decimal'] = htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results['both']).toContain('width="24" height="24"');
    expect(results['width']).toContain('width="24" height="24"');
    expect(results['zero']).toContain('width="0" height="0"');
    expect(results['decimal']).toContain('width="1.5" height="1.5"');

    const rect: string[] = [];
    service
      .loadIcon('test', 'rect', { width: '1.5' })
      .subscribe((svg) => rect.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);
    expect(rect[0]).toContain('width="1.5" height="0.75"');
  });

  it('sizes default dimensions from the icon aspect ratio and omits unset or none dimensions', () => {
    const results: string[] = [];
    service.loadIcon('fa', 'align-left').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/fa.json')
      .flush(ALIGN_LEFT_RESPONSE);

    expect(results[0]).toContain('width="1.28em" height="1em" viewBox="0 0 1792 1408"');

    const unsetBoth: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 'unset', height: 'unset' })
      .subscribe((svg) => unsetBoth.push(htmlOf(svg)));
    expect(unsetBoth[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1792 1408">',
    );

    const noneWidth: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 'none' })
      .subscribe((svg) => noneWidth.push(htmlOf(svg)));
    expect(noneWidth[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1792 1408">',
    );
    expect(noneWidth[0]).not.toContain('width="');
    expect(noneWidth[0]).not.toContain('height="');

    const unsetWidthOnly: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 'unset', height: 24 })
      .subscribe((svg) => unsetWidthOnly.push(htmlOf(svg)));
    expect(unsetWidthOnly[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 1792 1408">',
    );

    const unsetHeightOnly: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 24, height: 'unset' })
      .subscribe((svg) => unsetHeightOnly.push(htmlOf(svg)));
    expect(unsetHeightOnly[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" viewBox="0 0 1792 1408">',
    );

    const autoWidth: string[] = [];
    service
      .loadIcon('fa', 'align-left', { width: 'auto' })
      .subscribe((svg) => autoWidth.push(htmlOf(svg)));
    expect(autoWidth[0]).toContain('width="1792" height="1408" viewBox="0 0 1792 1408"');
  });

  it('emits exact intrinsic dimensions for auto sizing without floating noise', () => {
    const results: Record<string, string> = {};
    const response = {
      prefix: 'test',
      width: 7,
      height: 29,
      icons: { tall: { body: '<path d="Mtall"/>' } },
    };
    service
      .loadIcon('test', 'tall', { width: 'auto' })
      .subscribe((svg) => (results['width'] = htmlOf(svg)));
    service
      .loadIcon('test', 'tall', { height: 'auto' })
      .subscribe((svg) => (results['height'] = htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(response);

    expect(results['width']).toContain('width="7" height="29"');
    expect(results['height']).toContain('width="7" height="29"');
  });

  it('falls back to Iconify default 16px dimensions when the collection omits them', () => {
    const results: string[] = [];
    service.loadIcon('bi', 'home').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/bi.json').flush({
      prefix: 'bi',
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 16 16">',
    );
  });

  it('rebuilds the viewBox for quarter-turn rotations of non-square icons', () => {
    const base: string[] = [];
    service.loadIcon('test', 'rect').subscribe((svg) => base.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    expect(base[0]).toContain('width="2em" height="1em" viewBox="0 0 24 12"');

    const rotate90: string[] = [];
    service
      .loadIcon('test', 'rect', { rotate: '90deg' })
      .subscribe((svg) => rotate90.push(htmlOf(svg)));
    expect(rotate90[0]).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(rotate90[0]).toContain('<g transform="rotate(90 6 6)">');

    const rotate180: string[] = [];
    service
      .loadIcon('test', 'rect', { rotate: '180deg' })
      .subscribe((svg) => rotate180.push(htmlOf(svg)));
    expect(rotate180[0]).toContain('width="2em" height="1em" viewBox="0 0 24 12"');
    expect(rotate180[0]).toContain('<g transform="rotate(180 12 6)">');

    const rotate270: string[] = [];
    service
      .loadIcon('test', 'rect', { rotate: '270deg' })
      .subscribe((svg) => rotate270.push(htmlOf(svg)));
    expect(rotate270[0]).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(rotate270[0]).toContain('<g transform="rotate(-90 12 12)">');
  });

  it('expands the viewBox for arbitrary rotation angles so content is not clipped', () => {
    const results: string[] = [];
    service
      .loadIcon('test', 'rect', { rotate: '45deg' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    expect(results[0]).toContain('width="1em" height="1em"');
    expect(results[0]).toContain('viewBox="-0.728 -6.728 25.456 25.456"');
    expect(results[0]).toContain('<g transform="rotate(45 12 6)">');
  });

  it('applies flips before rotation', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home', { flip: 'horizontal', rotate: '90deg' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results[0]).toContain('<g transform="rotate(90 12 12) translate(24 0) scale(-1 1)">');
  });

  it('applies direct icon transforms', () => {
    const results: Record<string, string> = {};
    service
      .loadIcon('test', 'flipped')
      .subscribe((svg) => (results['flipped'] = htmlOf(svg)));
    service
      .loadIcon('test', 'rotated')
      .subscribe((svg) => (results['rotated'] = htmlOf(svg)));
    service.loadIcon('test', 'both').subscribe((svg) => (results['both'] = htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 12,
      icons: {
        flipped: { body: '<path d="Mflip"/>', hFlip: true },
        rotated: { body: '<path d="Mrot"/>', rotate: 1 },
        both: { body: '<path d="Mboth"/>', vFlip: true, rotate: 2 },
      },
    });

    expect(results['flipped']).toContain('<g transform="translate(24 0) scale(-1 1)">');
    expect(results['rotated']).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(results['rotated']).toContain('<g transform="rotate(90 6 6)">');
    expect(results['both']).toContain(
      '<g transform="rotate(180 12 6) translate(0 12) scale(1 -1)">',
    );
  });

  it('normalizes transformations across alias chains', () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'top').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { base: { body: '<path d="Mbase"/>' } },
      aliases: {
        middle: { parent: 'base', hFlip: true, rotate: 1 },
        top: { parent: 'middle', hFlip: true, rotate: 1 },
      },
    });

    expect(results[0]).toContain('<g transform="rotate(180 12 12)">');
  });

  it('applies alias dimension overrides over the resolved parent', () => {
    const results: Record<string, string> = {};
    service
      .loadIcon('test', 'partial', { width: 'auto', height: 'auto' })
      .subscribe((svg) => (results['partial'] = htmlOf(svg)));
    service
      .loadIcon('test', 'full', { width: 'auto', height: 'auto' })
      .subscribe((svg) => (results['full'] = htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 24,
      icons: {
        base: { body: '<path d="Mbase"/>', width: 20, height: 10, left: 2, top: 3 },
      },
      aliases: {
        partial: { parent: 'base', width: 30 },
        full: { parent: 'base', width: 30, height: 15, left: 4, top: 5 },
      },
    });

    expect(results['partial']).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="10" viewBox="2 3 30 10">',
    );
    expect(results['full']).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="15" viewBox="4 5 30 15">',
    );
  });

  it('applies a resolved alias rotation before user flips', () => {
    const results: string[] = [];
    service
      .loadIcon('test', 'rotated-alias', { flip: 'horizontal' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 12,
      icons: { base: { body: '<path d="Mbase"/>' } },
      aliases: {
        'rotated-alias': { parent: 'base', rotate: 1 },
      },
    });

    expect(results[0]).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(results[0]).toContain(
      '<g transform="translate(12 0) scale(-1 1)">' +
        '<g transform="rotate(90 6 6)"><path d="Mbase"/></g></g>',
    );
  });

  it('applies a built-in icon rotation before a user flip', () => {
    const results: string[] = [];
    service
      .loadIcon('test', 'rotated', { flip: 'horizontal' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 12,
      icons: {
        rotated: { body: '<path d="Mrot"/>', rotate: 1 },
      },
    });

    expect(results[0]).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(results[0]).toContain(
      '<g transform="translate(12 0) scale(-1 1)">' +
        '<g transform="rotate(90 6 6)"><path d="Mrot"/></g></g>',
    );
  });

  it('applies combined user flip and rotation to non-square icons in one stage', () => {
    const results: string[] = [];
    service
      .loadIcon('test', 'rect', { flip: 'vertical', rotate: '90deg' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    expect(results[0]).toContain('width="0.5em" height="1em" viewBox="0 0 12 24"');
    expect(results[0]).toContain(
      '<g transform="rotate(90 6 6) translate(0 12) scale(1 -1)">' +
        '<path d="Mrect"/></g>',
    );
  });

  it('rewrites SVG ids and references with unique values per rendered instance', () => {
    const first: string[] = [];
    const second: string[] = [];
    service.loadIcon('test', 'gradient').subscribe((svg) => first.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 24,
      icons: {
        gradient: {
          body:
            '<defs><linearGradient id="SVGgrad"><stop offset="0"/></linearGradient>' +
            '<mask id="SVGmask"><rect width="24" height="24"/></mask></defs>' +
            '<path id="SVGpath" fill="url(#SVGgrad)" mask="url(#SVGmask)"/>' +
            '<use href="#SVGpath"/><use xlink:href="#SVGpath"/>',
        },
      },
    });

    service.loadIcon('test', 'gradient').subscribe((svg) => second.push(htmlOf(svg)));

    expect(first.length).toBe(1);
    expect(second.length).toBe(1);

    const firstIds = [...first[0].matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    const secondIds = [...second[0].matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    expect(firstIds.length).toBe(3);
    expect(secondIds.length).toBe(3);
    expect(new Set([...firstIds, ...secondIds]).size).toBe(6);

    expect(first[0]).toContain(`fill="url(#${firstIds[0]})"`);
    expect(first[0]).toContain(`mask="url(#${firstIds[1]})"`);
    expect(first[0]).toContain(`href="#${firstIds[2]}"`);
    expect(first[0]).toContain(`xlink:href="#${firstIds[2]}"`);
    expect(first[0]).not.toContain('url(#SVGgrad)');
    expect(second[0]).toContain(`fill="url(#${secondIds[0]})"`);
  });

  it('builds fresh SVG ids for every subscription to a cached result observable', () => {
    service.loadIcon('test', 'gradient').subscribe();
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 24,
      icons: {
        gradient: {
          body:
            '<defs><linearGradient id="SVGgrad"><stop offset="0"/></linearGradient></defs>' +
            '<path id="SVGpath" fill="url(#SVGgrad)"/><use href="#SVGpath"/>',
        },
      },
    });

    const internals = service as unknown as { nextSvgId: number };
    const idBeforeLookup = internals.nextSvgId;
    const cached$ = service.loadIcon('test', 'gradient');
    expect(internals.nextSvgId).toBe(idBeforeLookup);

    const first: string[] = [];
    const second: string[] = [];
    cached$.subscribe((svg) => first.push(htmlOf(svg)));
    cached$.subscribe((svg) => second.push(htmlOf(svg)));

    expect(first.length).toBe(1);
    expect(second.length).toBe(1);
    expect(internals.nextSvgId).toBe(idBeforeLookup + 2);

    const firstIds = [...first[0].matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    const secondIds = [...second[0].matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    expect(firstIds.length).toBe(2);
    expect(secondIds.length).toBe(2);
    expect(new Set([...firstIds, ...secondIds]).size).toBe(4);

    expect(first[0]).toContain(`fill="url(#${firstIds[0]})"`);
    expect(first[0]).toContain(`href="#${firstIds[1]}"`);
    expect(second[0]).toContain(`fill="url(#${secondIds[0]})"`);
    expect(second[0]).toContain(`href="#${secondIds[1]}"`);
  });

  it('rewrites uppercase and whitespace-tolerant SVG id references but not embedded text', () => {
    const results: string[] = [];
    const body =
      '<defs><linearGradient ID="Grad"><stop offset="0"/></linearGradient>' +
      '<mask id="Mask"><rect width="24" height="24"/></mask></defs>' +
      '<path ID="Shape" d="Mshape" fill="URL( #Grad )" mask="url( \'#Mask\' )"/>' +
      '<use HREF="#Shape"/><use XLINK:HREF = "#Shape"/>' +
      '<animate attributeName="opacity" begin="Shape.click+1s" end="Shape.end; 2s" dur="1s"/>' +
      '<text id="Label">id="Shape" HREF="#Shape" URL( #Grad )</text>';
    service.loadIcon('test', 'case-refs').subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'case-refs': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    const gradId = /ID="(ngx-icon-[a-z0-9]+-\d+-Grad)"/.exec(svg)?.[1];
    const maskId = /id="(ngx-icon-[a-z0-9]+-\d+-Mask)"/.exec(svg)?.[1];
    const shapeId = /ID="(ngx-icon-[a-z0-9]+-\d+-Shape)"/.exec(svg)?.[1];
    const labelId = /id="(ngx-icon-[a-z0-9]+-\d+-Label)"/.exec(svg)?.[1];
    expect(gradId).toBeTruthy();
    expect(maskId).toBeTruthy();
    expect(shapeId).toBeTruthy();
    expect(labelId).toBeTruthy();
    expect(svg).toContain(`fill="URL( #${gradId} )"`);
    expect(svg).toContain(`mask="url( '#${maskId}' )"`);
    expect(svg).toContain(`<use HREF="#${shapeId}"/>`);
    expect(svg).toContain(`<use XLINK:HREF = "#${shapeId}"/>`);
    expect(svg).toContain(`begin="${shapeId}.click+1s" end="${shapeId}.end; 2s"`);
    expect(svg).toContain('>id="Shape" HREF="#Shape" URL( #Grad )</text>');
  });

  it('does not rewrite attribute-like data-id or text content when replacing ids', () => {
    const internals = service as unknown as { buildSafeSvg: (markup: string) => SafeHtml };
    const output = htmlOf(
      internals.buildSafeSvg(
        '<svg xmlns="http://www.w3.org/2000/svg">' +
          '<path id="shape" data-id="shape" d="Mshape"/>' +
          '<use href="#shape"/><text>id="shape"</text></svg>',
      ),
    );
    const shapeId = /id="(ngx-icon-[a-z0-9]+-\d+-shape)"/.exec(output)?.[1];
    expect(shapeId).toBeTruthy();
    expect(output).toContain('data-id="shape"');
    expect(output).toContain(`<use href="#${shapeId}"/>`);
    expect(output).toContain('<text>id="shape"</text>');
  });

  it('ignores unsafe width, height, and color inputs without attribute injection', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home', {
        width: '1em" onload="alert(1)',
        height: "2em' onload='alert(2)",
        color: 'red"; onload="alert(3)',
      })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    const svg = results[0];
    expect(svg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24">',
    );
    expect(svg).toContain('fill="currentColor"');
    expect(svg).not.toContain('onload');
    expect(svg).not.toContain('alert');
  });

  it('resolves and sanitizes each alias chain entry once per batch response', () => {
    const internals = service as unknown as {
      resolveIcon: (...args: unknown[]) => unknown;
    };
    const resolveSpy = spyOn(internals, 'resolveIcon').and.callThrough();

    const results: string[] = [];
    service
      .loadIcon('mdi', 'child-alias')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
      aliases: {
        parent: { parent: 'home' },
        'child-alias': { parent: 'parent', hFlip: true },
      },
    });

    expect(results[0]).toContain('Mhome');
    expect(resolveSpy.calls.count()).toBe(3);

    const cachedParentResults: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => cachedParentResults.push(htmlOf(svg)));
    expect(cachedParentResults[0]).toContain('Mhome');
    expect(resolveSpy.calls.count()).toBe(3);

    const directResults: string[] = [];
    service.loadIcon('mdi', 'direct').subscribe((svg) => directResults.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { direct: { body: '<path d="Mdirect"/>' } },
    });
    expect(directResults[0]).toContain('Mdirect');
    expect(resolveSpy.calls.count()).toBe(4);
  });

  it('caches resolved alias parents for direct reuse', () => {
    const aliasResults: string[] = [];
    service
      .loadIcon('mdi', 'home-alias')
      .subscribe((svg) => aliasResults.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
      aliases: { 'home-alias': { parent: 'home', hFlip: true } },
    });

    expect(aliasResults[0]).toContain('<g transform="translate(24 0) scale(-1 1)">');

    const directResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 16 })
      .subscribe((svg) => directResults.push(htmlOf(svg)));

    expect(directResults.length).toBe(1);
    expect(directResults[0]).toContain('width="16" height="16"');
    expect(directResults[0]).toContain('Mhome');
    expect(directResults[0]).not.toContain('scale(-1 1)');
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
  });

  it('deduplicates an in-flight icon request across different options', () => {
    const first: string[] = [];
    const second: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 24 })
      .subscribe((svg) => first.push(htmlOf(svg)));

    flushBatchWindow();
    const req = httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');

    service
      .loadIcon('mdi', 'home', { width: 32, color: '#123456' })
      .subscribe((svg) => second.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');

    req.flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    expect(first.length).toBe(1);
    expect(second.length).toBe(1);
    expect(first[0]).toContain('width="24" height="24"');
    expect(second[0]).toContain('width="32" height="32"');
    expect(second[0]).toContain('fill="#123456"');
  });

  it('reuses an in-flight request when a waiter briefly unsubscribes and resubscribes', () => {
    const first: string[] = [];
    const second: string[] = [];
    const firstSub = service
      .loadIcon('mdi', 'home', { width: 24 })
      .subscribe((svg) => first.push(htmlOf(svg)));

    flushBatchWindow();
    const request = httpMock.expectOne(
      (req) => req.url === 'https://api.iconify.design/mdi.json',
    );

    firstSub.unsubscribe();
    service
      .loadIcon('mdi', 'home', { width: 32, color: '#123456' })
      .subscribe((svg) => second.push(htmlOf(svg)));

    tick(10);
    flushBatchWindow();
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    request.flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    expect(first.length).toBe(0);
    expect(second.length).toBe(1);
    expect(second[0]).toContain('width="32" height="32"');
    expect(second[0]).toContain('fill="#123456"');
  });

  it('bounds result and icon data caches', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 1 })
      .subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });

    for (let i = 2; i <= 501; i++) {
      service.loadIcon('mdi', 'home', { width: i }).subscribe();
    }

    const internals = service as unknown as {
      cache: Map<string, string>;
      iconDataCache: Map<string, unknown>;
    };
    expect(internals.cache.size).toBe(500);

    for (let i = 0; i < 501; i++) {
      service.loadIcon('test', `icon-${i}`).subscribe();
    }
    flushBatchWindow();

    let requests = httpMock.match(
      (req) => req.url === 'https://api.iconify.design/test.json',
    );
    expect(requests.length).toBeGreaterThan(0);
    while (requests.length > 0) {
      for (const request of requests) {
        const names = (request.request.params.get('icons') ?? '').split(',');
        const icons: Record<string, { body: string }> = {};
        for (const name of names) {
          icons[name] = { body: `<path d="M${name}"/>` };
        }
        request.flush({ prefix: 'test', width: 24, height: 24, icons });
      }
      requests = httpMock.match(
        (req) => req.url === 'https://api.iconify.design/test.json',
      );
    }

    expect(internals.iconDataCache.size).toBe(500);
    expect(internals.cache.size).toBe(500);
  });

  it('errors with 404 for a missing icon and evicts the failed request', () => {
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'no-existe-xyz').subscribe({
      next: () => fail('should not emit'),
      error: (err) => errors.push(err),
    });

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({ prefix: 'mdi', icons: {} });

    expect(errors.length).toBe(1);
    expect((errors[0] as { status: number }).status).toBe(404);
    expect((errors[0] as { url?: string }).url).toContain('/mdi.json');
    expect((errors[0] as { url?: string }).url).toContain('icons=no-existe-xyz');

    // The failed request must not be replayed forever: a new call retries.
    service.loadIcon('mdi', 'no-existe-xyz').subscribe({ error: () => undefined });
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({ prefix: 'mdi', icons: {} });
  });

  it('retries a 429 response respecting Retry-After', () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('error code: 1015', {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '1' }),
      });

    tick(999);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    tick(1);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mhome');
  });

  it('honors Retry-After delays above 30 seconds without retrying early', () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('rate limited', {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '120' }),
      });

    tick(119999);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    tick(1);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mhome');
  });

  it('emits Error instances for invalid collection and icon names', () => {
    const collectionErrors: unknown[] = [];
    const iconErrors: unknown[] = [];
    service
      .loadIcon('../mdi', 'home')
      .subscribe({ error: (error) => collectionErrors.push(error) });
    service
      .loadIcon('mdi', 'Bad Name')
      .subscribe({ error: (error) => iconErrors.push(error) });

    expect(collectionErrors.length).toBe(1);
    expect(collectionErrors[0]).toBeInstanceOf(Error);
    expect((collectionErrors[0] as Error).message).toContain('Invalid Iconify collection name');
    expect(iconErrors.length).toBe(1);
    expect(iconErrors[0]).toBeInstanceOf(Error);
    expect((iconErrors[0] as Error).message).toContain('Invalid Iconify icon name');
  });

  it('preserves defined falsy values and normalizes option order in cache keys', () => {
    const internals = service as unknown as {
      buildCacheKey: (collection: string, icon: string, options: IconRequestOptions) => string;
    };
    const defaultKey = internals.buildCacheKey('mdi', 'home', {});
    const zeroWidthKey = internals.buildCacheKey('mdi', 'home', { width: 0 });
    expect(zeroWidthKey).not.toBe(defaultKey);

    const orderedA = internals.buildCacheKey('mdi', 'home', {
      width: 24,
      height: 12,
      color: '#fff',
    });
    const orderedB = internals.buildCacheKey('mdi', 'home', {
      color: '#fff',
      height: 12,
      width: 24,
    });
    expect(orderedA).toBe(orderedB);
    expect(internals.buildCacheKey('mdi', 'home', { color: 'a&b=c' })).not.toBe(
      internals.buildCacheKey('mdi', 'home', { color: 'a=b&c' }),
    );

    const zeroResults: string[] = [];
    const defaultResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 0 })
      .subscribe((svg) => zeroResults.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });
    service.loadIcon('mdi', 'home').subscribe((svg) => defaultResults.push(htmlOf(svg)));

    expect(zeroResults[0]).toContain('width="0" height="0"');
    expect(defaultResults[0]).toContain('width="1em" height="1em"');
  });

  it('supports Iconify quarter turns and legacy numeric degree rotation values', () => {
    const results: Record<string, string> = {};
    service.loadIcon('test', 'rect').subscribe((svg) => (results['base'] = htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    const cases: Array<[string, IconRequestOptions['rotate'], string]> = [
      ['quarter0', 0, 'viewBox="0 0 24 12"'],
      ['quarter1', 1, 'viewBox="0 0 12 24"'],
      ['quarter2', 2, 'viewBox="0 0 24 12"'],
      ['quarter3', 3, 'viewBox="0 0 12 24"'],
      ['quarterNegative1', -1, 'viewBox="0 0 12 24"'],
      ['quarterNegative2', -2, 'viewBox="0 0 24 12"'],
      ['quarterNegative3', -3, 'viewBox="0 0 12 24"'],
      ['unitlessQuarter', '1', 'viewBox="0 0 12 24"'],
      ['unitlessNegativeQuarter', '-1', 'viewBox="0 0 12 24"'],
      ['legacy45', 45, 'viewBox="-0.728 -6.728 25.456 25.456"'],
      ['legacy45String', '45', 'viewBox="-0.728 -6.728 25.456 25.456"'],
      ['legacyFractional', 1.5, 'viewBox="-0.153 -0.312 24.306 12.624"'],
      ['legacy90', 90, 'viewBox="0 0 12 24"'],
      ['legacy90String', '90', 'viewBox="0 0 12 24"'],
      ['legacy135', 135, 'viewBox="-0.728 -6.728 25.456 25.456"'],
      ['legacy180', 180, 'viewBox="0 0 24 12"'],
      ['legacy270', 270, 'viewBox="0 0 12 24"'],
      ['degString', '45deg', 'viewBox="-0.728 -6.728 25.456 25.456"'],
      ['normalized', '450deg', 'viewBox="0 0 12 24"'],
      ['negativeLegacy', -90, 'viewBox="0 0 12 24"'],
      ['negativeOutsideQuarterRange', -4, 'viewBox="-0.389 -0.822 24.779 13.645"'],
      ['invalid', '90junk', 'viewBox="0 0 24 12"'],
      ['invalidUnit', '1turn', 'viewBox="0 0 24 12"'],
    ];
    for (const [key, rotate, expected] of cases) {
      service
        .loadIcon('test', 'rect', { rotate })
        .subscribe((svg) => (results[key] = htmlOf(svg)));
      expect(results[key]).toContain(expected);
    }
  });

  it('keeps explicit deg and percent rotation syntax distinct from legacy numbers', () => {
    service.loadIcon('test', 'rect').subscribe();
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    const rotated = (rotate: string | number) => {
      const results: string[] = [];
      service.loadIcon('test', 'rect', { rotate }).subscribe((svg) => results.push(htmlOf(svg)));
      return results[0];
    };

    expect(rotated('90deg')).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated('45deg')).toContain('<g transform="rotate(45 12 6)">');
    expect(rotated('22.5deg')).toContain('<g transform="rotate(22.5 ');
    expect(rotated(0)).not.toContain('<g transform=');
    expect(rotated(1)).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated(2)).toContain('<g transform="rotate(180 12 6)">');
    expect(rotated(3)).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated(-1)).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated(-2)).toContain('<g transform="rotate(180 12 6)">');
    expect(rotated(-3)).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated('-2')).toContain('<g transform="rotate(180 12 6)">');
    expect(rotated(90)).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated('90')).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated(135)).toContain('<g transform="rotate(135 12 6)">');
    expect(rotated('135')).toContain('<g transform="rotate(135 12 6)">');
    expect(rotated(270)).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated('270')).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated(1.5)).toContain('<g transform="rotate(1.5 ');
    expect(rotated(-4)).toContain('<g transform="rotate(356 ');
    expect(rotated('25%')).toContain('<g transform="rotate(90 6 6)">');
    expect(rotated('50%')).toContain('<g transform="rotate(180 12 6)">');
    expect(rotated('75%')).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated('0%')).not.toContain('<g transform=');
    expect(rotated('100%')).not.toContain('<g transform=');
    expect(rotated('-25%')).toContain('<g transform="rotate(-90 12 12)">');
    expect(rotated('90junk%')).not.toContain('<g transform=');
  });

  it('draws the box rectangle matching the final viewBox after transforms', () => {
    const rotated: string[] = [];
    service
      .loadIcon('test', 'rect', { box: true, rotate: '45deg' })
      .subscribe((svg) => rotated.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    expect(rotated[0]).toContain(
      '<rect x="-0.728" y="-6.728" width="25.456" height="25.456" fill="rgba(255, 255, 255, 0)"/>',
    );
    expect(rotated[0]).toContain('viewBox="-0.728 -6.728 25.456 25.456"');

    const quarterTurn: string[] = [];
    service
      .loadIcon('test', 'rect', { box: true, rotate: 1 })
      .subscribe((svg) => quarterTurn.push(htmlOf(svg)));
    expect(quarterTurn[0]).toContain(
      '<rect x="0" y="0" width="12" height="24" fill="rgba(255, 255, 255, 0)"/>',
    );
    expect(quarterTurn[0]).toContain('viewBox="0 0 12 24"');
  });

  it('keeps the generated Iconify box rectangle transparent with the color option', () => {
    const results: string[] = [];
    service
      .loadIcon('test', 'rect', { box: true, color: '#f00' })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    expect(results.length).toBe(1);
    expect(results[0]).toContain(
      '<rect x="0" y="0" width="24" height="12" fill="rgba(255, 255, 255, 0)"/>',
    );
    expect(results[0]).toMatch(/<svg [^>]*color="#f00"[^>]*>/);
    expect(results[0]).not.toContain('fill="none"');
    expect(results[0]).not.toContain('stroke=');
  });

  it('cancels pending batches, timers, and retries when the last waiter unsubscribes', () => {
    spyOn(Math, 'random').and.returnValue(0.5);
    const queued = service.loadIcon('mdi', 'home').subscribe();
    queued.unsubscribe();
    flushBatchWindow();
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');

    const retrying = service.loadIcon('mdi', 'home').subscribe();
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('rate limited', { status: 429, statusText: 'Too Many Requests' });
    retrying.unsubscribe();
    tick(30000);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');

    const active = service.loadIcon('mdi', 'home').subscribe();
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');
    active.unsubscribe();
    tick(60000);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    expect([queued.closed, retrying.closed, active.closed]).toEqual([true, true, true]);
  });

  it('keeps an in-flight request alive while another waiter remains subscribed', () => {
    const first: string[] = [];
    const second: string[] = [];
    const firstSub = service
      .loadIcon('mdi', 'home')
      .subscribe((svg) => first.push(htmlOf(svg)));
    service
      .loadIcon('mdi', 'home', { width: 32 })
      .subscribe((svg) => second.push(htmlOf(svg)));
    firstSub.unsubscribe();

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(first.length).toBe(0);
    expect(second.length).toBe(1);
    expect(second[0]).toContain('width="32" height="32"');
  });

  it('times out hung requests and retries them before failing and evicting pending', () => {
    spyOn(Math, 'random').and.returnValue(0.5);
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'home').subscribe({
      next: () => fail('should not emit'),
      error: (error) => errors.push(error),
    });

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');

    for (let attempt = 0; attempt < 4; attempt++) {
      tick(REQUEST_TIMEOUT_MS);
      if (attempt < 3) {
        const delay = 250 * 2 ** attempt;
        tick(delay - 1);
        httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
        tick(1);
        httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');
      }
    }

    expect(errors.length).toBe(1);
    expect((errors[0] as { name?: string }).name).toBe('TimeoutError');

    const retried: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => retried.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    expect(retried.length).toBe(1);
  });

  it('validates collection and icon names and encodes request parameters', () => {
    const invalidPairs: Array<[string, string]> = [
      ['../mdi', 'home'],
      ['mdi/path', 'home'],
      ['Mdi', 'home'],
      ['', 'home'],
      ['mdi', ''],
      ['mdi', 'home,account'],
      ['mdi', 'a:b'],
      ['mdi', 'home\n'],
      ['mdi', 'Home'],
    ];
    for (const [collection, icon] of invalidPairs) {
      const errors: unknown[] = [];
      service.loadIcon(collection, icon).subscribe({
        next: () => fail('should not emit for invalid names'),
        error: (error) => errors.push(error),
      });
      expect(errors.length).toBe(1);
    }
    flushBatchWindow();
    httpMock.expectNone((req) => req.url.startsWith(ICONIFY_URL_PREFIX));

    const results: string[] = [];
    service
      .loadIcon('fa6-solid', 'arrow-left')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    const request = httpMock.expectOne(
      (req) => req.url === 'https://api.iconify.design/fa6-solid.json',
    );
    expect(request.request.params.get('icons')).toBe('arrow-left');
    expect(new URL(request.request.urlWithParams).searchParams.get('icons')).toBe('arrow-left');
    request.flush({
      prefix: 'fa6-solid',
      width: 24,
      height: 24,
      icons: { 'arrow-left': { body: '<path d="Marrow"/>' } },
    });
    expect(results.length).toBe(1);
    expect(results[0]).toContain('Marrow');
  });

  it('parses numeric and HTTP-date Retry-After values without capping server delays', () => {
    const internals = service as unknown as {
      retryDelayMs: (error: unknown, retryCount: number) => number;
    };
    spyOn(Math, 'random').and.returnValue(0.5);
    const errorWith = (headers?: HttpHeaders) =>
      new HttpErrorResponse({
        status: 429,
        statusText: 'Too Many Requests',
        headers,
      });

    expect(internals.retryDelayMs(errorWith(new HttpHeaders({ 'Retry-After': '2' })), 1)).toBe(
      2000,
    );
    expect(internals.retryDelayMs(errorWith(new HttpHeaders({ 'Retry-After': '120' })), 1)).toBe(
      120000,
    );

    const now = Date.now();
    const httpDate = new Date(now + 5000).toUTCString();
    expect(
      internals.retryDelayMs(errorWith(new HttpHeaders({ 'Retry-After': httpDate })), 1),
    ).toBe(Date.parse(httpDate) - now);
    expect(
      internals.retryDelayMs(
        errorWith(new HttpHeaders({ 'Retry-After': new Date(now - 5000).toUTCString() })),
        1,
      ),
    ).toBe(2000);
    expect(internals.retryDelayMs(errorWith(), 1)).toBe(2000);
  });

  it('applies bounded jitter to the 429 fallback backoff', () => {
    const internals = service as unknown as {
      retryDelayMs: (error: unknown, retryCount: number) => number;
    };
    const randomSpy = spyOn(Math, 'random').and.returnValue(0);
    const error = new HttpErrorResponse({
      status: 429,
      statusText: 'Too Many Requests',
    });

    const low = internals.retryDelayMs(error, 1);
    randomSpy.and.returnValue(1);
    const high = internals.retryDelayMs(error, 1);
    expect(low).toBe(1500);
    expect(high).toBe(2500);
    expect(low).toBeGreaterThan(250);

    randomSpy.and.returnValue(0);
    expect(internals.retryDelayMs(error, 2)).toBe(3000);
    randomSpy.and.returnValue(1);
    expect(internals.retryDelayMs(error, 2)).toBe(5000);
  });

  it('limits concurrent batch requests and drains queued work as slots free up', () => {
    const results: string[] = [];
    const collections = ['mdi', 'fa', 'bi', 'tabler', 'lucide', 'heroicons'];
    for (const collection of collections) {
      service
        .loadIcon(collection, 'home')
        .subscribe((svg) => results.push(htmlOf(svg)));
    }
    flushBatchWindow();

    const firstWave = httpMock.match(
      (req) => req.url.startsWith(ICONIFY_URL_PREFIX) && req.url.endsWith('.json'),
    );
    expect(firstWave.length).toBe(4);
    for (const request of firstWave) {
      request.flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    }

    const secondWave = httpMock.match(
      (req) => req.url.startsWith(ICONIFY_URL_PREFIX) && req.url.endsWith('.json'),
    );
    expect(secondWave.length).toBe(2);
    for (const request of secondWave) {
      request.flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    }
    expect(results.length).toBe(6);
  });

  it('shares 429 cooldown across queued and new batch requests', () => {
    spyOn(Math, 'random').and.returnValue(0.5);
    const mdiResults: string[] = [];
    const faResults: string[] = [];
    service
      .loadIcon('mdi', 'home')
      .subscribe((svg) => mdiResults.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('rate limited', { status: 429, statusText: 'Too Many Requests' });

    service.loadIcon('fa', 'home').subscribe((svg) => faResults.push(htmlOf(svg)));
    flushBatchWindow();
    tick(1949);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/fa.json');
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');

    tick(1);
    const due = httpMock.match(
      (req) =>
        req.url === 'https://api.iconify.design/mdi.json' ||
        req.url === 'https://api.iconify.design/fa.json',
    );
    expect(due.length).toBe(2);
    for (const request of due) {
      request.flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    }
    expect(mdiResults.length).toBe(1);
    expect(faResults.length).toBe(1);
  });

  it('records 429 cooldown on the final retry attempt and blocks queued and new batches', () => {
    spyOn(Math, 'random').and.returnValue(0.5);
    const mdiErrors: unknown[] = [];
    const lucideResults: string[] = [];
    const heroiconsResults: string[] = [];

    service.loadIcon('mdi', 'home').subscribe({
      next: () => fail('should not emit for repeated 429 responses'),
      error: (error) => mdiErrors.push(error),
    });
    flushBatchWindow();

    for (let attempt = 0; attempt < 3; attempt++) {
      httpMock
        .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
        .flush('rate limited', {
          status: 429,
          statusText: 'Too Many Requests',
          headers: new HttpHeaders({ 'Retry-After': '1' }),
        });
      tick(1000);
    }

    const finalMdiRequest = httpMock.expectOne(
      (req) => req.url === 'https://api.iconify.design/mdi.json',
    );
    service.loadIcon('fa', 'home').subscribe();
    service.loadIcon('bi', 'home').subscribe();
    service.loadIcon('tabler', 'home').subscribe();
    flushBatchWindow();
    const activeRequests = httpMock.match(
      (req) =>
        req.url === 'https://api.iconify.design/fa.json' ||
        req.url === 'https://api.iconify.design/bi.json' ||
        req.url === 'https://api.iconify.design/tabler.json',
    );
    expect(activeRequests.length).toBe(3);

    service.loadIcon('lucide', 'home').subscribe((svg) => lucideResults.push(htmlOf(svg)));
    flushBatchWindow();

    finalMdiRequest.flush('rate limited', {
      status: 429,
      statusText: 'Too Many Requests',
      headers: new HttpHeaders({ 'Retry-After': '5' }),
    });
    expect(mdiErrors.length).toBe(1);

    service.loadIcon('heroicons', 'home').subscribe((svg) => heroiconsResults.push(htmlOf(svg)));
    flushBatchWindow();

    tick(4949);
    httpMock.expectNone(
      (req) =>
        req.url === 'https://api.iconify.design/lucide.json' ||
        req.url === 'https://api.iconify.design/heroicons.json',
    );

    for (const request of activeRequests) {
      request.flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    }
    httpMock.expectNone(
      (req) =>
        req.url === 'https://api.iconify.design/lucide.json' ||
        req.url === 'https://api.iconify.design/heroicons.json',
    );

    tick(1);
    const due = httpMock.match(
      (req) =>
        req.url === 'https://api.iconify.design/lucide.json' ||
        req.url === 'https://api.iconify.design/heroicons.json',
    );
    expect(due.length).toBe(2);
    for (const request of due) {
      request.flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    }
    expect(lucideResults.length).toBe(1);
    expect(heroiconsResults.length).toBe(1);
  });

  it('rejects unsafe remote SVG bodies while rendering safe siblings', () => {
    const maliciousBodies: Record<string, string> = {
      script: '<script>alert(1)</script><path d="Mscript"/>',
      onload: '<path d="Monload" onload="alert(1)"/>',
      foreign: '<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>',
      'javascript-href': '<path id="p" d="Mj"/><use href="javascript:alert(1)"/>',
      'external-href': '<use href="https://evil.example/icon.svg#p"/>',
      'external-fill': '<path fill="url(https://evil.example/x.svg#g)" d="Murl"/>',
      'external-style-fill': '<path style="fill:url(https://evil.example/x.svg#g)" d="Mstyle"/>',
      'data-style-fill': '<path style="fill:url(data:image/png;base64,AAAA)" d="Mstyle"/>',
      'entity-href': '<use href="&#106;avascript:alert(1)"/>',
      initials: '<path d="Minitials" onclick="alert(1)"/>',
      'unsafe-style': '<path style="mask-type:alpha; background:url(https://evil.example/x)" d="Mstyle"/>',
      'external-xmlns': '<path xmlns="http://www.w3.org/1999/xhtml" d="Mxmlns"/>',
      'unsafe-class': '<path class="javascript:alert(1)" d="Mclass"/>',
    };
    const results: Record<string, string> = {};
    const errors: Record<string, unknown> = {};
    const subscribe = (name: string) => {
      service.loadIcon('test', name).subscribe({
        next: (svg) => (results[name] = htmlOf(svg)),
        error: (error) => (errors[name] = error),
      });
    };
    for (const name of [...Object.keys(maliciousBodies), 'safe']) {
      subscribe(name);
    }

    flushBatchWindow();
    const icons: Record<string, { body: string }> = {
      ...Object.fromEntries(
        Object.entries(maliciousBodies).map(([name, body]) => [name, { body }]),
      ),
      safe: { body: '<path d="Msafe"/>' },
    };
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(Object.keys(results)).toEqual(['safe']);
    expect(results['safe']).toContain('Msafe');
    for (const name of Object.keys(maliciousBodies)) {
      expect(errors[name]).toBeInstanceOf(Error);
      expect((errors[name] as Error).message).toContain('Unsafe or invalid SVG body');
    }
  });

  it('preserves safe defs, gradients, masks, filters, local references, and animations', () => {
    const results: string[] = [];
    const body =
      '<defs>' +
      '<linearGradient id="SVGgrad"><stop offset="0" stop-color="#fff"/>' +
      '<animate attributeName="x1" values="0;1" dur="1s"/></linearGradient>' +
      '<mask id="SVGmask"><rect width="24" height="24"/></mask>' +
      '<filter id="SVGfilter"><feGaussianBlur stdDeviation="2"/></filter>' +
      '</defs>' +
      '<path id="SVGpath" d="Msafe" fill="url(#SVGgrad)" mask="url(#SVGmask)" ' +
      'filter="url(#SVGfilter)"/>' +
      '<use href="#SVGpath"/><use xlink:href="#SVGpath"/>' +
      '<animateTransform attributeName="transform" type="rotate" from="0 12 12" ' +
      'to="360 12 12" dur="1s"/>' +
      '<set attributeName="opacity" to="0.5" begin="1s"/>';
    service
      .loadIcon('test', 'animated')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { animated: { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('stop-color="#fff"');
    expect(svg).toContain('<mask');
    expect(svg).toContain('<filter');
    expect(svg).toContain('<feGaussianBlur stdDeviation="2"/>');
    expect(svg).toContain('<animate ');
    expect(svg).toContain('animateTransform');
    expect(svg).toContain('<set ');
    expect(svg).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
    expect(svg).toMatch(/fill="url\(#ngx-icon-[a-z0-9]+-\d+-SVGgrad\)"/);
    expect(svg).toMatch(/mask="url\(#ngx-icon-[a-z0-9]+-\d+-SVGmask\)"/);
    expect(svg).toContain('href="#ngx-icon-');
    expect(svg).toContain('xlink:href="#ngx-icon-');
    expect(svg).not.toContain('url(#SVGgrad)');
  });

  it('accepts legitimate collection attributes while stripping ignorable ones', () => {
    const results: Record<string, string> = {};
    const icons = {
      tabler: { body: '<path class="icon-tabler" stroke="currentColor" d="Mtabler"/>' },
      'icon-park-solid': {
        body: '<g style="mask-type:alpha"><path fill="#000" d="Mpark"/></g>',
      },
      twemoji: { body: '<path xmlns="http://www.w3.org/2000/svg" d="Mtwemoji"/>' },
      openmoji: {
        body: '<path class="openmoji" paint-order="stroke" color="#000" d="Mopenmoji"/>',
      },
    };
    for (const name of Object.keys(icons)) {
      service
        .loadIcon('test', name)
        .subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(results['tabler']).toContain('Mtabler');
    expect(results['tabler']).not.toContain('class=');
    expect(results['icon-park-solid']).toContain('style="mask-type:alpha"');
    expect(results['icon-park-solid']).toContain('Mpark');
    expect(results['twemoji']).toContain('Mtwemoji');
    expect(results['twemoji']).not.toContain('<path xmlns');
    expect(results['openmoji']).toContain('paint-order="stroke"');
    expect(results['openmoji']).toContain('color="#000"');
    expect(results['openmoji']).not.toContain('class=');
  });

  it('inlines safe class styles without leaking global css', () => {
    const results: Record<string, string> = {};
    const icons = {
      'class-based': {
        body:
          '<style>.cls-1{fill:#fff;stroke:#000}</style>' +
          '<path class="cls-1" d="Mclass"/>',
      },
      'class-layout': {
        body:
          '<style>.cls-2{fill:red;display:none;visibility:hidden;transform:scale(2);' +
          'pointer-events:none}</style><path class="cls-2" d="Mlayout"/>',
      },
      'global-style': {
        body: '<style>*{display:none}:root{display:none}</style><path d="Mglobal"/>',
      },
      'style-import': {
        body: '<style>@import url("https://evil.example/x.css");</style><path d="Mimport"/>',
      },
    };
    for (const name of Object.keys(icons)) {
      service
        .loadIcon('test', name)
        .subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    for (const name of Object.keys(icons)) {
      expect(results[name]).not.toContain('<style');
      expect(results[name]).not.toContain('class=');
    }
    expect(results['class-based']).toContain('Mclass');
    expect(results['class-based']).toContain('style="fill:#fff;stroke:#000"');
    expect(results['class-layout']).toContain('Mlayout');
    expect(results['class-layout']).toContain('style="fill:red"');
    expect(results['class-layout']).not.toMatch(/display:|visibility:|transform:|pointer-events:/);
    expect(results['global-style']).toContain('Mglobal');
    expect(results['global-style']).not.toContain('display:none');
    expect(results['global-style']).not.toContain('style=');
    expect(results['style-import']).toContain('Mimport');
    expect(results['style-import']).not.toContain('@import');

    const container = document.createElement('div');
    container.innerHTML = results['global-style'];
    document.body.appendChild(container);
    try {
      expect(container.querySelector('svg')).not.toBeNull();
      expect(getComputedStyle(document.body).display).not.toBe('none');
      expect(getComputedStyle(container.querySelector('svg') as SVGElement).display).not.toBe(
        'none',
      );
      container.innerHTML = results['class-based'];
      const path = container.querySelector('path') as SVGPathElement;
      expect(getComputedStyle(path).fill).toBe('rgb(255, 255, 255)');
      expect(getComputedStyle(path).stroke).toBe('rgb(0, 0, 0)');
    } finally {
      container.remove();
    }
  });

  it('inlines styles using CSS cascade specificity, source order, and !important', () => {
    const results: Record<string, string> = {};
    const icons = {
      'class-beats-tag': {
        body:
          '<style>.cls{fill:#00f}path{fill:#f00}</style>' +
          '<path class="cls" d="Mclass-tag"/>',
      },
      'id-beats-class': {
        body:
          '<style>#target{fill:#0f0}.cls{fill:#00f}path{fill:#f00}</style>' +
          '<path id="target" class="cls" d="Mid-class"/>',
      },
      'source-order': {
        body: '<style>.cls{fill:#111}.cls{fill:#222}</style><path class="cls" d="Morder"/>',
      },
      'important-stylesheet': {
        body:
          '<style>path{fill:#111!important}</style>' +
          '<path style="fill:#222" d="Mimportant-sheet"/>',
      },
      'important-inline': {
        body:
          '<style>path{fill:#111!important}</style>' +
          '<path style="fill:#222!important" d="Mimportant-inline"/>',
      },
    };
    for (const name of Object.keys(icons)) {
      service.loadIcon('test', name).subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(results['class-beats-tag']).toContain('style="fill:#00f"');
    expect(results['id-beats-class']).toContain('style="fill:#0f0"');
    expect(results['source-order']).toContain('style="fill:#222"');
    expect(results['important-stylesheet']).toContain('style="fill:#111!important"');
    expect(results['important-inline']).toContain('style="fill:#222!important"');
  });

  it('matches svg root selectors without applying document-level selectors', () => {
    const results: Record<string, string> = {};
    const icons = {
      'root-selectors': {
        body:
          '<style>svg path{fill:#123}body path{fill:#000}' +
          'svg .cls{fill:#456;stroke:#789}</style>' +
          '<path d="Mplain"/><g><path class="cls" d="Mnested"/></g>',
      },
    };
    for (const name of Object.keys(icons)) {
      service.loadIcon('test', name).subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    const svg = results['root-selectors'];
    expect(svg).not.toContain('#000');
    expect(svg).toContain('Mplain');
    expect(svg).toContain('style="fill:#123"');
    expect(svg).toContain('Mnested');
    expect(svg).toContain('style="fill:#456;stroke:#789"');
  });

  it('applies root svg stylesheet declarations to the generated svg element', () => {
    const results: Record<string, string> = {};
    const icons = {
      'root-fill': {
        body:
          '<style>svg{fill:#f00;stroke:#00f}body{fill:#000}</style>' +
          '<path d="Mroot"/>',
      },
      'root-descendant': {
        body:
          '<style>svg{fill:#111}svg path{stroke:#222}</style>' +
          '<path d="Mdesc"/>',
      },
    };
    for (const name of Object.keys(icons)) {
      service.loadIcon('test', name).subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(results['root-fill']).toMatch(
      /<svg [^>]*style="fill:#f00;stroke:#00f"[^>]*>/,
    );
    expect(results['root-fill']).not.toContain('#000');
    expect(results['root-fill']).not.toContain('<style');
    expect(results['root-descendant']).toMatch(/<svg [^>]*style="fill:#111"[^>]*>/);
    expect(results['root-descendant']).toContain(
      '<path d="Mdesc" style="stroke:#222"/>',
    );
  });

  it('applies the color option to root svg stylesheet declarations', () => {
    const results: string[] = [];
    const body =
      '<style>svg{fill:currentColor;stroke:CURRENTCOLOR;fill-opacity:0.5}</style>' +
      '<path d="Mroot-color"/>';
    service
      .loadIcon('test', 'root-current-color', { color: '#123456' })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'root-current-color': { body } },
      });

    expect(results.length).toBe(1);
    expect(results[0]).toMatch(
      /<svg [^>]*style="fill:#123456;stroke:#123456;fill-opacity:0.5"[^>]*>/,
    );
    expect(results[0]).toMatch(/<svg [^>]*color="#123456"[^>]*>/);
    expect(results[0]).not.toMatch(/currentcolor/i);
  });

  it('sets the root SVG color and recolors SMIL color animation values', () => {
    const results: string[] = [];
    const body =
      '<path id="currentColor" d="Msafe"/>' +
      '<animate attributeName="fill" from="currentColor" to="currentColor" dur="1s"/>' +
      '<animateColor attributeName="stroke" from="CURRENTCOLOR" to="red" dur="1s"/>' +
      '<set attributeName="color" to="currentColor"/>' +
      '<animate attributeName="fill" values="currentColor;#fff" dur="1s"/>' +
      '<set attributeName="fill" to="url(#currentColor)"/>' +
      '<animate attributeName="opacity" from="currentColor" to="red" dur="1s"/>' +
      '<set attributeName="stroke-dasharray" to="currentColor"/>' +
      '<text>currentColor</text>';
    service
      .loadIcon('test', 'smil-color', { color: '#123456' })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'smil-color': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).toMatch(/<svg [^>]*color="#123456"[^>]*>/);
    expect(svg).toContain(
      '<animate attributeName="fill" from="#123456" to="#123456" dur="1s"/>',
    );
    expect(svg).toContain(
      '<animateColor attributeName="stroke" from="#123456" to="red" dur="1s"/>',
    );
    expect(svg).toContain('<set attributeName="color" to="#123456"/>');
    expect(svg).toContain('values="#123456;#fff"');
    expect(svg).toMatch(
      /<set attributeName="fill" to="url\(#ngx-icon-[a-z0-9]+-\d+-currentColor\)"\/>/,
    );
    expect(svg).toContain('attributeName="opacity" from="currentColor" to="red"');
    expect(svg).toContain('attributeName="stroke-dasharray" to="currentColor"');
    expect(svg).toContain('<text>currentColor</text>');
    expect(svg).not.toContain('url(#123456)');
  });

  it('rewrites local url() ids in root svg stylesheet declarations with escaped attributes', () => {
    const results: string[] = [];
    const body =
      "<style>svg{fill:url('#grad')}</style>" +
      '<defs><linearGradient id="grad"><stop offset="0" stop-color="#fff"/></linearGradient></defs>' +
      '<path d="Mroot-gradient"/>';
    service
      .loadIcon('test', 'root-gradient')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'root-gradient': { body } },
      });

    expect(results.length).toBe(1);
    expect(results[0]).toMatch(
      /<svg [^>]*style="fill:url\('#ngx-icon-[a-z0-9]+-\d+-grad'\)"[^>]*>/,
    );
    expect(results[0]).not.toContain("url('#grad')");

    const container = document.createElement('div');
    container.innerHTML = results[0];
    const root = container.querySelector('svg');
    expect(root).not.toBeNull();
    expect(root?.getAttribute('style')).toMatch(
      /^fill:url\(['"]#ngx-icon-[a-z0-9]+-\d+-grad['"]\)$/,
    );
  });

  it('accepts safe inline styles, markers, images, namespaces, and presentational attributes', () => {
    const results: Record<string, string> = {};
    const icons = {
      styled: {
        body:
          '<style>.cls-1{fill:#fff;stroke:#000}</style>' +
          '<defs><marker id="arrow" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto">' +
          '<path d="Mmarker" fill="#000"/></marker></defs>' +
          '<path class="cls-1" style="fill:#fff; stroke-width:2" d="Mstyled" marker-end="url(#arrow)"/>',
      },
      'inline-style': {
        body: '<path style="fill:#fff; opacity:0.5" d="Minline"/>',
      },
      'inner-xlink': {
        body:
          '<g xmlns:xlink="http://www.w3.org/1999/xlink" aria-label="Icon" role="img" ' +
          'xml:space="preserve" vector-effect="non-scaling-stroke" ' +
          'shape-rendering="geometricPrecision" transform-origin="center" ' +
          'data-legacy="x" unknown-attr="value">' +
          '<image href="#img" x="0" y="0" width="24" height="24"/>' +
          '<use xlink:href="#img"/><path id="img" d="Mimg"/></g>',
      },
    };
    for (const name of Object.keys(icons)) {
      service
        .loadIcon('test', name)
        .subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(results['styled']).toContain('<marker ');
    expect(results['styled']).toContain('Mstyled');
    expect(results['styled']).not.toContain('<style');
    expect(results['styled']).toContain('style="fill:#fff;stroke:#000;stroke-width:2"');
    expect(results['styled']).not.toContain('class=');
    expect(results['styled']).toMatch(/marker-end="url\(#ngx-icon-[a-z0-9]+-\d+-arrow\)"/);

    expect(results['inline-style']).toContain('style="fill:#fff;opacity:0.5"');
    expect(results['inline-style']).toContain('Minline');

    const innerXlink = results['inner-xlink'];
    expect(innerXlink).toContain('<image ');
    expect(innerXlink).toContain('<use xlink:href="#ngx-icon-');
    expect(innerXlink).toContain('aria-label="Icon"');
    expect(innerXlink).toContain('role="img"');
    expect(innerXlink).toContain('xml:space="preserve"');
    expect(innerXlink).toContain('vector-effect="non-scaling-stroke"');
    expect(innerXlink).toContain('shape-rendering="geometricPrecision"');
    expect(innerXlink).toContain('transform-origin="center"');
    expect(innerXlink).not.toContain('data-legacy');
    expect(innerXlink).not.toContain('unknown-attr');
    expect((innerXlink.match(/xmlns:xlink=/g) ?? []).length).toBe(1);
  });

  it('allows local fragment url() in inline style and rewrites ids', () => {
    const results: string[] = [];
    const body =
      '<defs><linearGradient id="grad"><stop offset="0" stop-color="#fff"/></linearGradient></defs>' +
      '<path style="fill:url(#grad); stroke:#000" d="Mstyle"/>';
    service
      .loadIcon('test', 'styled-gradient')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'styled-gradient': { body } },
      });

    expect(results.length).toBe(1);
    expect(results[0]).toMatch(
      /style="fill:url\(#ngx-icon-[a-z0-9]+-\d+-grad\);stroke:#000"/,
    );
  });

  it('serializes entity-decoded quotes in single-quoted style attributes safely', () => {
    const results: Record<string, string> = {};
    const errors: Record<string, unknown> = {};
    const icons = {
      'single-quoted-apostrophe': {
        body: "<path style='font-family:&#39;Arial&#39;;fill:#123' d='Maptext'/>",
      },
      'single-quoted-named-apostrophe': {
        body: "<path style='font-family:&apos;Arial&apos;' d='Mapos'/>",
      },
      'single-quoted-double-quote': {
        body: "<path style='font-family:&#34;Arial&#34;' d='Mdropped'/>",
      },
      'single-quoted-smuggle': {
        body: "<path style='fill:red&#39; onload=&#39;alert(1)' d='Msmuggle'/>",
      },
      'single-quoted-rejected': {
        body: "<path style='font-family:&#39;Arial&#39;' onload='alert(1)' d='Mrejected'/>",
      },
    };
    for (const name of Object.keys(icons)) {
      service.loadIcon('test', name).subscribe({
        next: (svg) => (results[name] = htmlOf(svg)),
        error: (error) => (errors[name] = error),
      });
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    expect(errors['single-quoted-rejected']).toBeInstanceOf(Error);
    expect(results['single-quoted-rejected']).toBeUndefined();

    const container = document.createElement('div');
    container.innerHTML = results['single-quoted-apostrophe'];
    const path = container.querySelector('path');
    expect(path?.getAttribute('d')).toBe('Maptext');
    expect(path?.getAttribute('style')).toBe("font-family:'Arial';fill:#123");
    expect(
      Array.from(path?.attributes ?? [])
        .map((attribute) => attribute.name)
        .sort(),
    ).toEqual(['d', 'style']);
    expect(results['single-quoted-apostrophe']).not.toContain("style='");

    expect(results['single-quoted-named-apostrophe']).toContain(
      `style="font-family:'Arial'"`,
    );
    expect(results['single-quoted-double-quote']).toContain("<path d='Mdropped'/>");
    expect(results['single-quoted-smuggle']).toContain("<path d='Msmuggle'/>");
    expect(results['single-quoted-smuggle']).not.toMatch(/onload/i);
  });

  it('accepts animateColor, mpath, and view elements', () => {
    const results: string[] = [];
    const body =
      '<defs><path id="motion-path" d="M0 0"/></defs>' +
      '<animateColor attributeName="fill" from="currentColor" to="#ff0000" dur="1s"/>' +
      '<animateMotion dur="1s"><mpath href="#motion-path"/></animateMotion>' +
      '<view id="icon-view" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" zoomAndPan="disable"/>' +
      '<path d="Msafe"/>';
    service
      .loadIcon('test', 'svg-features')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'svg-features': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).toContain('<animateColor ');
    expect(svg).toContain('attributeName="fill"');
    expect(svg).toContain('<mpath ');
    expect(svg).toMatch(/<mpath href="#ngx-icon-[a-z0-9]+-\d+-motion-path"\/>/);
    expect(svg).toContain('<view ');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('zoomAndPan="disable"');
    expect(svg).toContain('Msafe');
  });

  it('strips unsupported harmless elements and attributes instead of rejecting the icon', () => {
    const results: Record<string, string> = {};
    const errors: Record<string, unknown> = {};
    const body =
      '<metadata xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
      '<rdf:Description>ignored</rdf:Description></metadata>' +
      '<unknown-element custom="value">' +
      '<path d="Mkept" unknown-attr="ignored"/></unknown-element>' +
      '<path d="Mdirect"/>';
    service.loadIcon('test', 'harmless-unknown').subscribe({
      next: (svg) => (results['harmless-unknown'] = htmlOf(svg)),
      error: (error) => (errors['harmless-unknown'] = error),
    });
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'harmless-unknown': { body } },
      });

    expect(errors['harmless-unknown']).toBeUndefined();
    const svg = results['harmless-unknown'];
    expect(svg).toContain('Mkept');
    expect(svg).toContain('Mdirect');
    expect(svg).not.toContain('metadata');
    expect(svg).not.toContain('rdf');
    expect(svg).not.toContain('unknown-element');
    expect(svg).not.toContain('ignored');
    expect(svg).not.toContain('custom=');
    expect(svg).not.toContain('unknown-attr');
  });

  it('drops text inside stripped sanitizer elements while keeping safe nested elements', () => {
    const results: string[] = [];
    const body =
      '<metadata>secret-metadata</metadata>' +
      '<unknown-element>leaked-wrapper-text' +
      '<path d="Mkept-child"/>' +
      '<metadata>nested-secret</metadata>' +
      '<g><text>kept-text</text></g>' +
      'trailing-leak' +
      '</unknown-element>' +
      '<text>visible-label</text>';
    service
      .loadIcon('test', 'ignored-text')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'ignored-text': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).not.toContain('secret-metadata');
    expect(svg).not.toContain('leaked-wrapper-text');
    expect(svg).not.toContain('nested-secret');
    expect(svg).not.toContain('trailing-leak');
    expect(svg).toContain('Mkept-child');
    expect(svg).toContain('<g><text>kept-text</text></g>');
    expect(svg).toContain('<text>visible-label</text>');
  });

  it('applies tag, id, and descendant stylesheet selectors only inside the icon', () => {
    const results: Record<string, string> = {};
    const icons = {
      selectors: {
        body:
          '<style>' +
          'path{fill:#111}' +
          '#special{stroke:#222}' +
          '.group path{fill:#333}' +
          'g#outer .deep circle{fill:#444}' +
          '*{display:none}' +
          '</style>' +
          '<g class="group"><path id="special" d="Mgroup"/></g>' +
          '<path d="Moutside"/>' +
          '<g id="outer"><g class="deep"><circle cx="2" cy="2" r="1"/></g></g>' +
          '<circle cx="4" cy="4" r="1"/>',
      },
      plain: { body: '<path d="Mplain"/>' },
    };
    for (const name of Object.keys(icons)) {
      service
        .loadIcon('test', name)
        .subscribe((svg) => (results[name] = htmlOf(svg)));
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({ prefix: 'test', width: 24, height: 24, icons });

    for (const name of Object.keys(icons)) {
      expect(results[name]).not.toContain('<style');
      expect(results[name]).not.toContain('class=');
      expect(results[name]).not.toContain('display:none');
    }
    const svg = results['selectors'];
    expect(svg).toMatch(
      /<path id="ngx-icon-[a-z0-9]+-\d+-special" d="Mgroup" style="fill:#333;stroke:#222"\/>/,
    );
    expect(svg).toContain('<path d="Moutside" style="fill:#111"/>');
    expect(svg).toContain('<circle cx="2" cy="2" r="1" style="fill:#444"/>');
    expect(svg).toContain('<circle cx="4" cy="4" r="1"/>');
    expect((svg.match(/style=/g) ?? []).length).toBe(3);
    expect(results['plain']).toContain('<path d="Mplain"/>');
    expect(results['plain']).not.toContain('style=');
  });

  it('strips CSS keyframe and animation rules while keeping safe declarations', () => {
    const results: string[] = [];
    const body =
      '<style>' +
      '@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}' +
      '@-webkit-keyframes spin{0%{opacity:0}100%{opacity:1}}' +
      '.spin{animation:spin 1s linear infinite;-webkit-animation:spin 1s linear infinite;fill:#555}' +
      '@media (prefers-color-scheme:dark){path{fill:#000}}' +
      '</style><path class="spin" d="Mspin"/>';
    service
      .loadIcon('test', 'animated-css')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'animated-css': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).toContain('<path d="Mspin" style="fill:#555"/>');
    expect(svg).not.toContain('<style');
    expect(svg).not.toContain('animation');
    expect(svg).not.toContain('@keyframes');
    expect(svg).not.toContain('@media');
  });

  it('rewrites aria idref lists when prefixing svg ids', () => {
    const results: string[] = [];
    const body =
      '<title id="title">Label</title><desc id="desc">Description</desc>' +
      '<path id="shape" aria-labelledby="title desc" aria-describedby="desc" ' +
      'aria-controls="shape title" aria-activedescendant="title" d="Mshape"/>';
    service
      .loadIcon('test', 'a11y')
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { a11y: { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    const titleId = /id="(ngx-icon-[a-z0-9]+-\d+-title)"/.exec(svg)?.[1];
    const descId = /id="(ngx-icon-[a-z0-9]+-\d+-desc)"/.exec(svg)?.[1];
    const shapeId = /id="(ngx-icon-[a-z0-9]+-\d+-shape)"/.exec(svg)?.[1];
    expect(titleId).toBeTruthy();
    expect(descId).toBeTruthy();
    expect(shapeId).toBeTruthy();
    expect(svg).toContain(`aria-labelledby="${titleId} ${descId}"`);
    expect(svg).toContain(`aria-describedby="${descId}"`);
    expect(svg).toContain(`aria-controls="${shapeId} ${titleId}"`);
    expect(svg).toContain(`aria-activedescendant="${titleId}"`);
    expect(svg).not.toContain('aria-labelledby="title');
  });

  it('rejects malformed responses and evicts pending waiters', () => {
    const bodies: Array<object | null> = [null, { prefix: 'mdi', icons: null }, { prefix: 'mdi' }];
    for (const body of bodies) {
      const errors: unknown[] = [];
      service.loadIcon('mdi', 'home').subscribe({
        next: () => fail('should not emit for malformed response'),
        error: (error) => errors.push(error),
      });
      flushBatchWindow();
      httpMock
        .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
        .flush(body);
      expect(errors.length).toBe(1);
      expect((errors[0] as Error).message).toContain('Invalid Iconify response');
    }
  });

  it('accepts empty icon bodies as blank SVGs and validates malformed dimensions', () => {
    const results: Record<string, string> = {};
    const errors: Record<string, unknown> = {};
    const subscribeIcon = (name: string) => {
      service.loadIcon('test', name).subscribe({
        next: (svg) => (results[name] = htmlOf(svg)),
        error: (error) => (errors[name] = error),
      });
    };
    for (const name of [
      'good',
      'empty-body',
      'whitespace-body',
      'number-body',
      'bad-width',
      'constructor',
    ]) {
      subscribeIcon(name);
    }
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: {
          good: { body: '<path d="Mgood"/>' },
          'empty-body': { body: '' },
          'whitespace-body': { body: ' \n\t ' },
          'number-body': { body: 42 },
          'bad-width': { body: '<path d="Mbad"/>', width: Infinity },
        },
      });

    expect(results['good']).toContain('Mgood');
    expect(errors['empty-body']).toBeUndefined();
    expect(errors['whitespace-body']).toBeUndefined();
    expect(results['empty-body']).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"></svg>',
    );
    expect(results['whitespace-body']).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"></svg>',
    );
    expect(errors['number-body']).toBeTruthy();
    expect(errors['bad-width']).toBeTruthy();
    expect((errors['constructor'] as { status?: number }).status).toBe(404);
    expect(Object.keys(results)).toEqual(['good', 'empty-body', 'whitespace-body']);

    const cachedEmpty: string[] = [];
    service.loadIcon('test', 'empty-body', { width: 32 }).subscribe((svg) =>
      cachedEmpty.push(htmlOf(svg)),
    );
    expect(cachedEmpty.length).toBe(1);
    expect(cachedEmpty[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"></svg>',
    );
    flushBatchWindow();
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/test.json');
  });

  it('strips malformed non-executable local url attributes from published icon bodies', () => {
    const results: Record<string, string> = {};
    const body =
      '<defs><linearGradient id="waffle-gradient"><stop stop-color="#fff"/></linearGradient></defs>' +
      '<path fill="url(#waffle-gradient)" d="Msafe"/>' +
      '<path fill-opacity=".07" fill="url(#patternwaffle-pattern-1" d="Mwaffle"/>';
    service
      .loadIcon('logos', 'waffle-icon')
      .subscribe((svg) => (results['waffle-icon'] = htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/logos.json')
      .flush({
        prefix: 'logos',
        width: 256,
        height: 256,
        icons: { 'waffle-icon': { body, height: 168, hidden: true } },
      });

    const svg = results['waffle-icon'];
    expect(svg).toBeTruthy();
    expect(svg).toContain('Mwaffle');
    expect(svg).toContain('fill-opacity=".07"');
    expect(svg).toContain('Msafe');
    expect(svg).not.toContain('patternwaffle-pattern-1');
    expect(svg).toMatch(/fill="url\(#ngx-icon-[a-z0-9]+-\d+-waffle-gradient\)"/);
  });

  it('gives SVG ids unique prefixes across service instances', () => {
    const otherService = TestBed.runInInjectionContext(() => new IconifyService());
    const first: string[] = [];
    const second: string[] = [];
    const response = {
      prefix: 'test',
      width: 24,
      height: 24,
      icons: {
        gradient: {
          body:
            '<defs><linearGradient id="SVGgrad"><stop offset="0"/></linearGradient></defs>' +
            '<path fill="url(#SVGgrad)"/>',
        },
      },
    };
    service.loadIcon('test', 'gradient').subscribe((svg) => first.push(htmlOf(svg)));
    otherService.loadIcon('test', 'gradient').subscribe((svg) => second.push(htmlOf(svg)));
    flushBatchWindow();
    const requests = httpMock.match(
      (req) => req.url === 'https://api.iconify.design/test.json',
    );
    expect(requests.length).toBe(2);
    for (const request of requests) {
      request.flush(response);
    }
    const firstId = /id="(ngx-icon-[a-z0-9]+-\d+-SVGgrad)"/.exec(first[0])?.[1];
    const secondId = /id="(ngx-icon-[a-z0-9]+-\d+-SVGgrad)"/.exec(second[0])?.[1];
    expect(firstId).toBeTruthy();
    expect(secondId).toBeTruthy();
    expect(firstId).not.toBe(secondId);
    expect(first[0]).toContain(`fill="url(#${firstId})"`);
    expect(second[0]).toContain(`fill="url(#${secondId})"`);
  });

  it('declares the xlink namespace only when the generated SVG uses xlink references', () => {
    const xlinkResults: string[] = [];
    service
      .loadIcon('test', 'linked')
      .subscribe((svg) => xlinkResults.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/test.json').flush({
      prefix: 'test',
      width: 24,
      height: 24,
      icons: {
        linked: { body: '<path id="shape" d="Mshape"/><use xlink:href="#shape"/>' },
      },
    });
    expect(xlinkResults[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1em" height="1em" viewBox="0 0 24 24">',
    );

    const plainResults: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => plainResults.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });
    expect(plainResults[0]).not.toContain('xmlns:xlink');
  });

  it('scales derived dimensions for complex CSS expressions on non-square icons', () => {
    const results: Record<string, string> = {};
    service
      .loadIcon('test', 'rect', { width: 'calc(100% / 3)' })
      .subscribe((svg) => (results['calcWidth'] = htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush(RECT_RESPONSE);

    service
      .loadIcon('test', 'rect', { width: 'var(--icon-size)' })
      .subscribe((svg) => (results['varWidth'] = htmlOf(svg)));
    service
      .loadIcon('test', 'rect', { height: 'calc(100% / 3)' })
      .subscribe((svg) => (results['calcHeight'] = htmlOf(svg)));
    service
      .loadIcon('test', 'rect', { height: 'var(--icon-size)' })
      .subscribe((svg) => (results['varHeight'] = htmlOf(svg)));

    expect(results['calcWidth']).toContain(
      'width="calc(100% / 3)" height="calc((calc(100% / 3)) * 0.5)"',
    );
    expect(results['varWidth']).toContain(
      'width="var(--icon-size)" height="calc((var(--icon-size)) * 0.5)"',
    );
    expect(results['calcHeight']).toContain(
      'width="calc((calc(100% / 3)) * 2)" height="calc(100% / 3)"',
    );
    expect(results['varHeight']).toContain(
      'width="calc((var(--icon-size)) * 2)" height="var(--icon-size)"',
    );
  });

  it('keeps complex CSS expressions unchanged for square icons', () => {
    const results: Record<string, string> = {};
    service
      .loadIcon('mdi', 'home', { width: 'calc(100% / 3)' })
      .subscribe((svg) => (results['calcWidth'] = htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    service
      .loadIcon('mdi', 'home', { width: 'var(--icon-size)' })
      .subscribe((svg) => (results['varWidth'] = htmlOf(svg)));

    expect(results['calcWidth']).toContain(
      'width="calc(100% / 3)" height="calc(100% / 3)"',
    );
    expect(results['varWidth']).toContain(
      'width="var(--icon-size)" height="var(--icon-size)"',
    );
  });

  it('accepts modern CSS units, env(), hwb(), and case-insensitive dimension keywords', () => {
    service.loadIcon('mdi', 'home').subscribe();
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    const modernDimensions: Array<[string, string]> = [
      ['50cqw', '50cqw'],
      ['25cqh', '25cqh'],
      ['10cqi', '10cqi'],
      ['10cqb', '10cqb'],
      ['min(10cqmin, 20px)', 'min(10cqmin, 20px)'],
      ['max(10cqmax, 20px)', 'max(10cqmax, 20px)'],
      ['10dvh', '10dvh'],
      ['10dvw', '10dvw'],
      ['10svh', '10svh'],
      ['10svw', '10svw'],
      ['10lvh', '10lvh'],
      ['10lvw', '10lvw'],
      ['2lh', '2lh'],
      ['2rlh', '2rlh'],
      ['4q', '4q'],
      ['env(safe-area-inset-top, 8px)', 'env(safe-area-inset-top, 8px)'],
    ];
    for (const [width, expected] of modernDimensions) {
      const results: string[] = [];
      service.loadIcon('mdi', 'home', { width }).subscribe((svg) => results.push(htmlOf(svg)));
      expect(results[0]).toContain(`width="${expected}" height="${expected}"`);
    }

    const colors = ['hwb(120 30% 50%)', 'hwb(120 30% 50% / 0.5)', 'contrast-color(#fff)'];
    for (const color of colors) {
      const results: string[] = [];
      service.loadIcon('mdi', 'home', { color }).subscribe((svg) => results.push(htmlOf(svg)));
      expect(results[0]).toContain(`fill="${color}"`);
    }

    const autoResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 'AUTO', height: 'AuTo' })
      .subscribe((svg) => autoResults.push(htmlOf(svg)));
    expect(autoResults[0]).toContain('width="24" height="24"');

    const noneResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 'NONE' })
      .subscribe((svg) => noneResults.push(htmlOf(svg)));
    expect(noneResults[0]).not.toContain('width="');
    expect(noneResults[0]).not.toContain('height="');

    const unsetResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { width: 'UNSET', height: 24 })
      .subscribe((svg) => unsetResults.push(htmlOf(svg)));
    expect(unsetResults[0]).not.toContain('width="');
    expect(unsetResults[0]).toContain('height="24"');
  });

  it('accepts safe CSS colors and dimension expressions', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home', {
        width: 'calc(1em + 8px)',
        height: 'min(2em, 32px)',
        color: 'var(--mat-sys-on-surface-variant)',
      })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    expect(results[0]).toContain('width="calc(1em + 8px)"');
    expect(results[0]).toContain('height="min(2em, 32px)"');
    expect(results[0]).toContain('fill="var(--mat-sys-on-surface-variant)"');

    const rgbResults: string[] = [];
    service
      .loadIcon('mdi', 'home', { color: 'rgb(255 0 0 / 50%)' })
      .subscribe((svg) => rgbResults.push(htmlOf(svg)));
    expect(rgbResults[0]).toContain('fill="rgb(255 0 0 / 50%)"');
  });

  it('accepts balanced nested parentheses in safe CSS functions', () => {
    service.loadIcon('mdi', 'home').subscribe();
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    const accepted = [
      'calc((100% - 20px) / 2)',
      'calc((1em + 2px) * 2)',
      'calc(((100% - 20px) / 2) + 4px)',
      'min((100% - 1px), 2em)',
      'max((10px + 1em), 20px)',
      'clamp(1px, (2vw + 1px), 3px)',
    ];
    for (const width of accepted) {
      const results: string[] = [];
      service.loadIcon('mdi', 'home', { width }).subscribe((svg) => results.push(htmlOf(svg)));
      expect(results[0]).toContain(`width="${width}" height="${width}"`);
    }

    const rejected = [
      'calc((1em + 2px)',
      'calc(1em + 2px))',
      'calc(((1em + 2px))',
      'calc(())',
      'calc((1em + 2px); color: red)',
      'calc(url(https://evil.example/x))',
    ];
    for (const width of rejected) {
      const results: string[] = [];
      service.loadIcon('mdi', 'home', { width }).subscribe((svg) => results.push(htmlOf(svg)));
      expect(results[0]).toContain('width="1em" height="1em"');
    }
  });

  it('replaces currentColor case-insensitively only in paint attributes and style color properties', () => {
    const results: string[] = [];
    const body =
      '<path id="currentColor" fill="currentcolor" stroke="CURRENTCOLOR" color="CurrentColor" ' +
      'aria-label="currentColor" d="Mheader"/>' +
      '<path fill="url(#currentColor)" flood-color="currentcolor" lighting-color="currentcolor" ' +
      'solid-color="currentcolor" d="Mpaint"/>' +
      '<g style="fill:currentcolor;stroke:CURRENTCOLOR;color:currentcolor;stop-color:currentcolor;' +
      'flood-color:currentcolor;lighting-color:currentcolor;solid-color:currentcolor;' +
      'fill-opacity:0.5;stroke-dasharray:currentColor"><path d="Mstyle"/></g>' +
      '<text>currentColor</text><use href="#currentColor"/>';
    service
      .loadIcon('test', 'paint-color', { color: '#123456' })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/test.json')
      .flush({
        prefix: 'test',
        width: 24,
        height: 24,
        icons: { 'paint-color': { body } },
      });

    expect(results.length).toBe(1);
    const svg = results[0];
    expect(svg).toMatch(/id="ngx-icon-[a-z0-9]+-\d+-currentColor"/);
    expect(svg).toContain('fill="#123456"');
    expect(svg).toContain('stroke="#123456"');
    expect(svg).toContain('color="#123456"');
    expect(svg).toContain('flood-color="#123456"');
    expect(svg).toContain('lighting-color="#123456"');
    expect(svg).toContain('solid-color="#123456"');
    expect(svg).toContain('aria-label="currentColor"');
    expect(svg).toMatch(/fill="url\(#ngx-icon-[a-z0-9]+-\d+-currentColor\)"/);
    expect(svg).toMatch(/href="#ngx-icon-[a-z0-9]+-\d+-currentColor"/);
    expect(svg).toContain('<text>currentColor</text>');
    expect(svg).toContain(
      'style="fill:#123456;stroke:#123456;color:#123456;stop-color:#123456;' +
        'flood-color:#123456;lighting-color:#123456;solid-color:#123456;' +
        'fill-opacity:0.5;stroke-dasharray:currentColor"',
    );
    expect(svg).not.toContain('currentcolor');
    expect(svg).not.toContain('url(#123456)');
  });

  it('rejects CSS injection payloads and ignores null or non-string values', () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home', {
        width: '1em; background:url(javascript:alert(1))',
        height: null as unknown as string,
        color: 'url(javascript:alert(1))',
      })
      .subscribe((svg) => results.push(htmlOf(svg)));
    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });

    expect(results[0]).toContain('width="1em" height="1em"');
    expect(results[0]).toContain('fill="currentColor"');
    expect(results[0]).not.toMatch(/javascript|expression|onload|alert|url\(/i);

    const payloads: IconRequestOptions[] = [
      { width: 'calc(1em + 2px); color:red' },
      { width: 'expression(alert(1))' },
      { width: 'clamp(1px, 2vw, 3px) <script>' },
      { width: 'env(url(javascript:alert(1)))' },
      { width: 'env(safe-area-inset-top) expression(alert(1))' },
      { width: '10cqw; background:url(x)' },
      { color: 'var(--x); background:url(x)' },
      { color: 'rgb(0,0,0)" onload="alert(1)' },
      { color: 'hwb(120 30% 50%); background:url(x)' },
      { color: 'hwb(120 30% 50%)" onload="alert(1)' },
      { color: '\\75rl(javascript:alert(1))' },
      { color: null as unknown as string },
      { width: null as unknown as string, height: null as unknown as string },
    ];
    for (const options of payloads) {
      const out: string[] = [];
      service.loadIcon('mdi', 'home', options).subscribe((svg) => out.push(htmlOf(svg)));
      expect(out[0]).toContain('width="1em" height="1em"');
      expect(out[0]).toContain('fill="currentColor"');
      expect(out[0]).not.toMatch(/javascript|expression|onload|alert|url\(|<script/i);
    }
  });
});

class FakePendingTasks {
  activeCount = 0;
  onRelease?: () => void;

  add(): () => void {
    this.activeCount += 1;
    let released = false;
    return () => {
      if (released) {
        return;
      }
      released = true;
      this.activeCount = Math.max(0, this.activeCount - 1);
      this.onRelease?.();
    };
  }

  run(fn: () => Promise<unknown>): void {
    const release = this.add();
    void Promise.resolve(fn()).finally(release);
  }
}

describe('IconifyService on the server', () => {
  let service: IconifyService;
  let httpMock: HttpTestingController;
  let pendingTasks: FakePendingTasks;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-01-01T00:00:00.000Z'));
  });

  beforeEach(async () => {
    pendingTasks = new FakePendingTasks();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PendingTasks, useValue: pendingTasks },
      ],
    }).compileComponents();

    service = TestBed.inject(IconifyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jasmine.clock().uninstall();
  });

  it('holds a pending task during a server request and releases it on success', () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));
    expect(pendingTasks.activeCount).toBe(1);

    flushBatchWindow();
    expect(pendingTasks.activeCount).toBe(1);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(pendingTasks.activeCount).toBe(0);
    expect(results.length).toBe(1);
  });

  it('delivers the icon and persists transfer state before releasing the pending task', () => {
    const stateKey = makeStateKey<Record<string, unknown>>('ngx-icons-extra.icon-data');
    const transferState = TestBed.inject(TransferState);
    const observed: Array<{ activeCount: number; result: string }> = [];
    let releasedAfterPersist = false;
    pendingTasks.onRelease = () => {
      releasedAfterPersist = transferState.get(stateKey, null) !== null;
    };
    service.loadIcon('mdi', 'home').subscribe((svg) => {
      observed.push({
        activeCount: pendingTasks.activeCount,
        result: htmlOf(svg),
      });
    });
    expect(pendingTasks.activeCount).toBe(1);

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(observed.length).toBe(1);
    expect(observed[0].activeCount).toBe(1);
    expect(observed[0].result).toContain('Mhome');
    expect(releasedAfterPersist).toBeTrue();
    expect(pendingTasks.activeCount).toBe(0);
  });

  it('delivers server icon errors before releasing the pending task', () => {
    const observed: number[] = [];
    service.loadIcon('mdi', 'missing').subscribe({
      next: () => fail('should not emit for a missing icon'),
      error: () => observed.push(pendingTasks.activeCount),
    });
    expect(pendingTasks.activeCount).toBe(1);

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: {},
    });

    expect(observed).toEqual([1]);
    expect(pendingTasks.activeCount).toBe(0);
  });

  it('delivers malformed server response errors before releasing the pending task', () => {
    const observed: number[] = [];
    service.loadIcon('mdi', 'home').subscribe({
      next: () => fail('should not emit for a malformed response'),
      error: () => observed.push(pendingTasks.activeCount),
    });
    expect(pendingTasks.activeCount).toBe(1);

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({ malformed: true });

    expect(observed).toEqual([1]);
    expect(pendingTasks.activeCount).toBe(0);
  });

  it('does not retry or wait out a large Retry-After on the server', () => {
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'home').subscribe({
      next: () => fail('should not emit for a rate-limited server request'),
      error: (error) => errors.push(error),
    });
    expect(pendingTasks.activeCount).toBe(1);

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('rate limited', {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '120' }),
      });

    expect(errors.length).toBe(1);
    expect((errors[0] as { status?: number }).status).toBe(429);
    expect(pendingTasks.activeCount).toBe(0);

    tick(120000);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    expect(pendingTasks.activeCount).toBe(0);
  });

  it('does not retry server timeout failures', () => {
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'home').subscribe({
      next: () => fail('should not emit for a timed-out server request'),
      error: (error) => errors.push(error),
    });

    flushBatchWindow();
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json');
    tick(REQUEST_TIMEOUT_MS);

    expect(errors.length).toBe(1);
    expect((errors[0] as { name?: string }).name).toBe('TimeoutError');
    expect(pendingTasks.activeCount).toBe(0);
    tick(60000);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
  });
});

describe('IconifyService in the browser', () => {
  let service: IconifyService;
  let httpMock: HttpTestingController;
  let pendingTasks: FakePendingTasks;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-01-01T00:00:00.000Z'));
  });

  beforeEach(async () => {
    pendingTasks = new FakePendingTasks();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: PendingTasks, useValue: pendingTasks },
      ],
    }).compileComponents();

    service = TestBed.inject(IconifyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jasmine.clock().uninstall();
  });

  it('does not register PendingTasks for browser requests or retries', () => {

    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));
    expect(pendingTasks.activeCount).toBe(0);

    flushBatchWindow();
    expect(pendingTasks.activeCount).toBe(0);
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('rate limited', {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '1' }),
      });
    expect(pendingTasks.activeCount).toBe(0);

    tick(999);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    tick(1);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mhome');
    expect(pendingTasks.activeCount).toBe(0);
  });
});

describe('IconifyService TransferState handoff', () => {
  const ICON_DATA_KEY = makeStateKey<Record<string, unknown>>('ngx-icons-extra.icon-data');

  beforeEach(() => {
    jasmine.clock().install();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it('reuses server-loaded icon data on the client without another request', async () => {
    const pendingTasks = new FakePendingTasks();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PendingTasks, useValue: pendingTasks },
      ],
    }).compileComponents();

    const serverService = TestBed.inject(IconifyService);
    const serverHttp = TestBed.inject(HttpTestingController);
    const serverResults: string[] = [];
    serverService
      .loadIcon('mdi', 'home', { width: 32 })
      .subscribe((svg) => serverResults.push(htmlOf(svg)));

    flushBatchWindow();
    serverHttp
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
      });

    expect(serverResults.length).toBe(1);
    const serverTransferState = TestBed.inject(TransferState);
    const transferred = serverTransferState.get(ICON_DATA_KEY, null);
    expect(transferred).toBeTruthy();
    expect(Object.keys(transferred ?? {})).toEqual([JSON.stringify(['mdi', 'home'])]);
    serverHttp.verify();
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: TransferState, useValue: serverTransferState },
      ],
    }).compileComponents();

    const clientService = TestBed.inject(IconifyService);
    const clientHttp = TestBed.inject(HttpTestingController);
    const clientResults: string[] = [];
    clientService
      .loadIcon('mdi', 'home', { width: 48, color: '#ff0000' })
      .subscribe((svg) => clientResults.push(htmlOf(svg)));

    expect(clientResults.length).toBe(1);
    expect(clientResults[0]).toContain('width="48" height="48"');
    expect(clientResults[0]).toContain('fill="#ff0000"');
    expect(clientResults[0]).toContain('Mhome');
    clientHttp.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    clientHttp.verify();
  });

  it('restores transferred empty icon bodies as blank SVGs', async () => {
    const transferState = new TransferState();
    transferState.set(ICON_DATA_KEY, {
      [JSON.stringify(['mdi', 'blank'])]: {
        body: '',
        width: 24,
        height: 24,
        left: 0,
        top: 0,
        transform: { hFlip: false, vFlip: false, rotate: 0 },
      },
    });
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: TransferState, useValue: transferState },
      ],
    }).compileComponents();

    const service = TestBed.inject(IconifyService);
    const httpMock = TestBed.inject(HttpTestingController);
    const results: string[] = [];
    service.loadIcon('mdi', 'blank').subscribe((svg) => results.push(htmlOf(svg)));

    expect(results.length).toBe(1);
    expect(results[0]).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"></svg>',
    );
    flushBatchWindow();
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
    httpMock.verify();
  });

  it('ignores unsafe transferred entries instead of rendering them', async () => {
    const transferState = new TransferState();
    transferState.set(ICON_DATA_KEY, {
      [JSON.stringify(['mdi', 'home'])]: {
        body: '<script>alert(1)</script>',
        width: 24,
        height: 24,
        left: 0,
        top: 0,
        transform: { hFlip: false, vFlip: false, rotate: 0 },
      },
    });
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: TransferState, useValue: transferState },
      ],
    }).compileComponents();

    const service = TestBed.inject(IconifyService);
    const httpMock = TestBed.inject(HttpTestingController);
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));

    expect(results.length).toBe(0);
    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: { home: { body: '<path d="Mhome"/>' } },
      });
    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mhome');
    httpMock.verify();
  });

  it('persists transferred icon data once per batch instead of once per icon', async () => {
    const pendingTasks = new FakePendingTasks();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PendingTasks, useValue: pendingTasks },
      ],
    }).compileComponents();

    const service = TestBed.inject(IconifyService);
    const httpMock = TestBed.inject(HttpTestingController);
    const transferState = TestBed.inject(TransferState);
    const setSpy = spyOn(transferState, 'set').and.callThrough();
    const names = ['one', 'two', 'three'];
    for (const name of names) {
      service.loadIcon('mdi', name).subscribe();
    }

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: Object.fromEntries(
          names.map((name) => [name, { body: `<path d="M${name}"/>` }]),
        ),
      });

    expect(setSpy).toHaveBeenCalledTimes(1);
    const transferred = transferState.get(ICON_DATA_KEY, null);
    expect(Object.keys(transferred ?? {}).sort()).toEqual(
      names.map((name) => JSON.stringify(['mdi', name])).sort(),
    );
    httpMock.verify();
  });

  it('bounds transferred icon data by serialized byte size', async () => {
    const pendingTasks = new FakePendingTasks();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: PendingTasks, useValue: pendingTasks },
      ],
    }).compileComponents();

    const service = TestBed.inject(IconifyService);
    const httpMock = TestBed.inject(HttpTestingController);
    const transferState = TestBed.inject(TransferState);
    const names = Array.from({ length: 20 }, (_, index) => `icon-${index}`);
    for (const name of names) {
      service.loadIcon('mdi', name).subscribe();
    }

    flushBatchWindow();
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({
        prefix: 'mdi',
        width: 24,
        height: 24,
        icons: Object.fromEntries(
          names.map((name) => [
            name,
            { body: `<path d="M${'x'.repeat(20 * 1024)}${name}"/>` },
          ]),
        ),
      });

    const transferred = transferState.get(ICON_DATA_KEY, null);
    expect(transferred).toBeTruthy();
    const keys = Object.keys(transferred ?? {});
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.length).toBeLessThan(names.length);
    expect(keys).toContain(JSON.stringify(['mdi', 'icon-19']));
    expect(JSON.stringify(transferred).length).toBeLessThanOrEqual(128 * 1024);
    httpMock.verify();
  });
});

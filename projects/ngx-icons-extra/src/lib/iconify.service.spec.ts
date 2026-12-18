import { HttpHeaders } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SafeHtml } from '@angular/platform-browser';
import { IconifyService } from './iconify.service';

function htmlOf(value: SafeHtml): string {
  return String(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('IconifyService', () => {
  let service: IconifyService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    service = TestBed.inject(IconifyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('batches icons from the same collection into a single JSON request', async () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));
    service.loadIcon('mdi', 'account').subscribe((svg) => results.push(htmlOf(svg)));

    await sleep(60);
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

  it('reuses cached icon data for different options without a new request', async () => {
    const first: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => first.push(htmlOf(svg)));
    await sleep(60);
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

  it('resolves aliases and applies flip and color options locally', async () => {
    const results: string[] = [];
    service
      .loadIcon('mdi', 'home-alias', { flip: 'vertical', color: '#00ff00' })
      .subscribe((svg) => results.push(htmlOf(svg)));

    await sleep(60);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
      aliases: { 'home-alias': { parent: 'home', hFlip: true } },
    });

    expect(results[0]).toContain('fill="#00ff00"');
    expect(results[0]).toContain('translate(24 0) scale(-1 1)');
    expect(results[0]).toContain('translate(0 24) scale(1 -1)');
  });

  it('errors with 404 for a missing icon and evicts the failed request', async () => {
    const errors: unknown[] = [];
    service.loadIcon('mdi', 'no-existe-xyz').subscribe({
      next: () => fail('should not emit'),
      error: (err) => errors.push(err),
    });

    await sleep(60);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({ prefix: 'mdi', icons: {} });

    expect(errors.length).toBe(1);
    expect((errors[0] as { status: number }).status).toBe(404);

    // The failed request must not be replayed forever: a new call retries.
    service.loadIcon('mdi', 'no-existe-xyz').subscribe({ error: () => undefined });
    await sleep(60);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({ prefix: 'mdi', icons: {} });
  });

  it('retries a 429 response respecting Retry-After', async () => {
    const results: string[] = [];
    service.loadIcon('mdi', 'home').subscribe((svg) => results.push(htmlOf(svg)));

    await sleep(60);
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush('error code: 1015', {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': '1' }),
      });

    await sleep(1100);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });

    expect(results.length).toBe(1);
    expect(results[0]).toContain('Mhome');
  });
});

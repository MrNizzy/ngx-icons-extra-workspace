import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, PLATFORM_ID, makeStateKey, signal, TransferState } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { NgxIcon } from './ngx-icons-extra';

@Component({
  imports: [NgxIcon],
  template: `
    <div class="icon-container">
      <ngx-icon
        [collection]="collection()"
        [icon]="icon()"
        [width]="width"
        [height]="height"
        [color]="color"
        [rotate]="rotate"
      />
    </div>
  `,
  styles: `
    .icon-container {
      width: 200px;
      height: 100px;
    }
  `,
})
class TestHost {
  collection = signal('mdi');
  icon = signal('home');
  width: string | number | undefined;
  height: string | number | undefined;
  color: string | undefined;
  rotate: string | number | undefined;
}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon collection="mdi" icon="home" width="24" height="24" />`,
})
class StaticSizeHost {}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon class="css-sized-icon" collection="mdi" icon="home" />`,
  styles: `
    .css-sized-icon {
      width: 32px;
      height: 40px;
    }
  `,
})
class CssSizedIconHost {}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon class="css-width-sized-icon" collection="mdi" icon="home" />`,
  styles: `
    .css-width-sized-icon {
      width: 32px;
    }
  `,
})
class CssSingleAxisSizedIconHost {}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon collection="mdi" icon="home" style="width: 32px; height: 32px" />`,
})
class InlineSizedIconHost {}

@Component({
  imports: [NgxIcon],
  template: `
    <ngx-icon
      collection="mdi"
      icon="home"
      [width]="width()"
      [height]="height()"
      style="width: 20px; height: 20px"
    />
  `,
})
class DynamicSizedIconHost {
  readonly width = signal<string | number | undefined>(24);
  readonly height = signal<string | number | undefined>(24);
}

@Component({
  imports: [NgxIcon],
  template: `
    <ngx-icon
      collection="mdi"
      icon="home"
      data-ngx-icon-host-styles="width height aspect-ratio"
      style="width: 96px; height: 48px; aspect-ratio: 2 / 1"
      [width]="width()"
      [height]="height()"
    />
  `,
})
class HydratedSizedIconHost {
  readonly width = signal<string | number | undefined>(undefined);
  readonly height = signal<string | number | undefined>(undefined);
}

const SSR_ORIGINAL_HOST_STYLES = `enc:${encodeURIComponent(
  JSON.stringify([
    ['width', '100px', ''],
    ['height', '50px', ''],
  ]),
)}`;

@Component({
  imports: [NgxIcon],
  template: `
    <ngx-icon
      collection="mdi"
      icon="home"
      data-ngx-icon-host-styles="${SSR_ORIGINAL_HOST_STYLES}"
      style="width: 24px; height: 16px"
    />
  `,
})
class HydratedOriginalStyleIconHost {}

@Component({
  imports: [NgxIcon],
  template: `
    <ngx-icon
      collection="mdi"
      icon="home"
      data-ngx-icon-host-styles="${SSR_ORIGINAL_HOST_STYLES}"
      style="width: 24px; height: 16px"
      [width]="width()"
      [height]="height()"
    />
  `,
})
class HydratedOriginalDynamicIconHost {
  readonly width = signal<string | number | undefined>(24);
  readonly height = signal<string | number | undefined>(16);
}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon class="css-aspect-icon" collection="mdi" icon="home" />`,
  styles: `
    .css-aspect-icon {
      width: 32px;
      aspect-ratio: 16 / 9;
    }
  `,
})
class CssAspectRatioIconHost {}

@Component({
  imports: [NgxIcon],
  template: `
    <ngx-icon
      collection="mdi"
      icon="home"
      style="width: 32px; aspect-ratio: 16 / 9"
    />
  `,
})
class InlineAspectRatioIconHost {}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon
    class="dynamic-class-aspect-icon"
    [class.square]="square()"
    collection="mdi"
    icon="home"
  />`,
  styles: `
    .dynamic-class-aspect-icon {
      width: 32px;
    }
    .dynamic-class-aspect-icon.square {
      aspect-ratio: 16 / 9;
    }
  `,
})
class DynamicClassAspectIconHost {
  readonly square = signal(false);
}

@Component({
  imports: [NgxIcon],
  template: `
    <div class="icon-ancestor" [class.wide]="wide()">
      <ngx-icon class="ancestor-aspect-icon" collection="mdi" icon="home" />
    </div>
  `,
  styles: `
    .ancestor-aspect-icon {
      width: 32px;
    }
    .icon-ancestor.wide .ancestor-aspect-icon {
      aspect-ratio: 16 / 9;
    }
  `,
})
class DynamicAncestorAspectIconHost {
  readonly wide = signal(false);
}

@Component({
  imports: [NgxIcon],
  template: `<ngx-icon class="media-aspect-icon" collection="mdi" icon="home" />`,
  styles: `
    .media-aspect-icon {
      width: 32px;
    }
    @media (min-width: 1px) {
      .media-aspect-icon {
        aspect-ratio: 4 / 3;
      }
    }
  `,
})
class MediaAspectIconHost {}

describe('NgxIcon', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    jasmine.clock().install();
    await TestBed.configureTestingModule({
      imports: [
        TestHost,
        StaticSizeHost,
        CssSizedIconHost,
        CssSingleAxisSizedIconHost,
        InlineSizedIconHost,
        DynamicSizedIconHost,
        HydratedSizedIconHost,
        HydratedOriginalStyleIconHost,
        HydratedOriginalDynamicIconHost,
        CssAspectRatioIconHost,
        InlineAspectRatioIconHost,
        DynamicClassAspectIconHost,
        DynamicAncestorAspectIconHost,
        MediaAspectIconHost,
      ],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jasmine.clock().uninstall();
  });

  function createFixture(
    width?: string | number,
    height?: string | number,
  ): ComponentFixture<TestHost> {
    const fixture = TestBed.createComponent(TestHost);
    fixture.componentInstance.width = width;
    fixture.componentInstance.height = height;
    fixture.detectChanges();
    return fixture;
  }

  function detectHostChanges<T>(fixture: ComponentFixture<T>): void {
    fixture.detectChanges();
    fixture.detectChanges();
  }

  function flushIcon<T>(fixture: ComponentFixture<T>): void {
    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });
    fixture.detectChanges();
  }

  it('should create and complete its scheduled request', () => {
    const fixture = createFixture();
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;
    expect(component).toBeTruthy();

    flushIcon(fixture);
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).not.toBeNull();
  });

  it('clears the stale svg while a new input is loading or becomes empty', () => {
    const fixture = createFixture();
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;

    flushIcon(fixture);
    expect(component.svg()).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).not.toBeNull();

    fixture.componentInstance.icon.set('account');
    detectHostChanges(fixture);
    expect(component.svg()).toBeNull();
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).toBeNull();

    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { account: { body: '<path d="Maccount"/>' } },
    });
    fixture.detectChanges();
    expect(component.svg()).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).not.toBeNull();

    fixture.componentInstance.collection.set('');
    detectHostChanges(fixture);
    expect(component.svg()).toBeNull();
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).toBeNull();
  });

  it('exposes load errors and resets them for the next load', () => {
    const fixture = createFixture();
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;

    jasmine.clock().tick(50);
    httpMock
      .expectOne((req) => req.url === 'https://api.iconify.design/mdi.json')
      .flush({ prefix: 'mdi', icons: {} });
    fixture.detectChanges();
    expect(component.svg()).toBeNull();
    expect(component.error()).toBeTruthy();
    expect((component.error() as { status?: number }).status).toBe(404);
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).toBeNull();

    fixture.componentInstance.icon.set('account');
    detectHostChanges(fixture);
    expect(component.error()).toBeNull();

    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { account: { body: '<path d="Maccount"/>' } },
    });
    fixture.detectChanges();
    expect(component.error()).toBeNull();
    expect(component.svg()).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ngx-icon svg')).not.toBeNull();

    fixture.componentInstance.icon.set('');
    detectHostChanges(fixture);
    expect(component.svg()).toBeNull();
  });

  it('keeps natural em sizing and host sizing styles on the injected svg', () => {
    const fixture = createFixture();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement | null;
    expect(svg).not.toBeNull();
    const styles = getComputedStyle(svg as SVGSVGElement);
    expect(styles.display).toBe('block');
    expect(styles.flexShrink).toBe('0');
    expect(svg?.getAttribute('width')).toBe('1em');
    expect(svg?.getAttribute('height')).toBe('1em');
    expect(styles.width).toBe('16px');
    expect(styles.height).toBe('16px');
    expect(getComputedStyle(host).display).toBe('inline-flex');
  });

  it('applies safe CSS function dimensions to the host and fills the svg', () => {
    const fixture = createFixture('calc(1em + 8px)', 'var(--icon-size)');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(host.style.width).toBe('calc(1em + 8px)');
    expect(host.style.height).toBe('var(--icon-size)');
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('100%');
  });

  it('fills a host sized only with consumer CSS', () => {
    const fixture = TestBed.createComponent(CssSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(getComputedStyle(host).width).toBe('32px');
    expect(getComputedStyle(host).height).toBe('40px');
    expect(getComputedStyle(svg).width).toBe('32px');
    expect(getComputedStyle(svg).height).toBe('40px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(32);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(40);
  });

  it('derives the missing CSS-only axis from the icon aspect ratio', () => {
    const fixture = TestBed.createComponent(CssSingleAxisSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(getComputedStyle(host).width).toBe('32px');
    expect(getComputedStyle(host).height).toBe('32px');
    expect(getComputedStyle(svg).width).toBe('32px');
    expect(getComputedStyle(svg).height).toBe('32px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(32);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(32);
  });

  it('preserves consumer CSS and inline aspect-ratio values', () => {
    const cssFixture = TestBed.createComponent(CssAspectRatioIconHost);
    cssFixture.detectChanges();
    flushIcon(cssFixture);
    const cssHost = cssFixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(cssHost.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(getComputedStyle(cssHost).aspectRatio).not.toBe('24 / 24');
    expect(getComputedStyle(cssHost).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(cssHost.getBoundingClientRect().width)).toBe(32);
    expect(Math.round(cssHost.getBoundingClientRect().height)).toBe(18);

    const inlineFixture = TestBed.createComponent(InlineAspectRatioIconHost);
    inlineFixture.detectChanges();
    inlineFixture.detectChanges();
    const inlineHost = inlineFixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(inlineHost.style.getPropertyValue('aspect-ratio')).toBe('16 / 9');
    expect(getComputedStyle(inlineHost).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(inlineHost.getBoundingClientRect().width)).toBe(32);
    expect(Math.round(inlineHost.getBoundingClientRect().height)).toBe(18);
  });

  it('preserves consumer inline width and height styles', () => {
    const fixture = TestBed.createComponent(InlineSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(host.style.width).toBe('32px');
    expect(host.style.height).toBe('32px');
    expect(getComputedStyle(host).width).toBe('32px');
    expect(getComputedStyle(host).height).toBe('32px');
    expect(getComputedStyle(svg).width).toBe('32px');
    expect(getComputedStyle(svg).height).toBe('32px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(32);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(32);
  });

  it('lets a consumer stateful class aspect-ratio win after load through the cascade', () => {
    const fixture = TestBed.createComponent(DynamicClassAspectIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);

    fixture.componentInstance.square.set(true);
    fixture.detectChanges();
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(18);

    fixture.componentInstance.square.set(false);
    fixture.detectChanges();
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);
  });

  it('lets a consumer inline aspect-ratio win after load without observer refreshes', async () => {
    const fixture = createFixture(32);
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);

    host.style.setProperty('aspect-ratio', '16 / 9');
    await Promise.resolve();
    fixture.detectChanges();
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('16 / 9');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(18);
  });

  it('lets a consumer stylesheet aspect-ratio win after load through the cascade', async () => {
    const fixture = TestBed.createComponent(CssSingleAxisSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);

    const style = document.createElement('style');
    style.textContent = '.css-width-sized-icon { aspect-ratio: 16 / 9; }';
    document.head.appendChild(style);
    try {
      fixture.detectChanges();
      expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
      expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
      expect(Math.round(host.getBoundingClientRect().height)).toBe(18);
    } finally {
      style.remove();
      fixture.detectChanges();
    }
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);
  });

  it('lets ancestor state aspect-ratio rules win after load', () => {
    const fixture = TestBed.createComponent(DynamicAncestorAspectIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);

    fixture.componentInstance.wide.set(true);
    fixture.detectChanges();
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(18);

    fixture.componentInstance.wide.set(false);
    fixture.detectChanges();
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);
  });

  it('lets media query aspect-ratio rules win after load', () => {
    const fixture = TestBed.createComponent(MediaAspectIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('4/3');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(24);
  });

  it('does not attach per-icon document or resize observers', () => {
    const mutationObserverSpy = spyOn(window, 'MutationObserver').and.callThrough();
    const resizeObserverSpy = spyOn(window, 'ResizeObserver').and.callThrough();

    const fixture = createFixture();
    flushIcon(fixture);

    expect(mutationObserverSpy).not.toHaveBeenCalled();
    expect(resizeObserverSpy).not.toHaveBeenCalled();
  });

  it('restores inline host sizing when width and height inputs are removed', () => {
    const fixture = TestBed.createComponent(DynamicSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.width).toBe('24px');
    expect(host.style.height).toBe('24px');

    fixture.componentInstance.width.set(undefined);
    fixture.componentInstance.height.set(undefined);
    fixture.detectChanges();
    fixture.detectChanges();
    expect(host.style.width).toBe('20px');
    expect(host.style.height).toBe('20px');
  });

  it('preserves external inline width and height mutations when inputs are cleared', () => {
    const fixture = TestBed.createComponent(DynamicSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.width).toBe('24px');
    expect(host.style.height).toBe('24px');

    host.style.width = '40px';
    host.style.height = '30px';

    fixture.componentInstance.width.set(undefined);
    fixture.componentInstance.height.set(undefined);
    detectHostChanges(fixture);

    expect(host.style.width).toBe('40px');
    expect(host.style.height).toBe('30px');
  });

  it('refreshes saved host styles after an external mutation before restoring them', () => {
    const fixture = TestBed.createComponent(DynamicSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    host.style.width = '40px';

    fixture.componentInstance.width.set(32);
    detectHostChanges(fixture);
    expect(host.style.width).toBe('32px');

    fixture.componentInstance.width.set(undefined);
    detectHostChanges(fixture);
    expect(host.style.width).toBe('40px');
    expect(host.style.height).toBe('24px');
  });

  it('preserves a consumer dynamic inline aspect-ratio while the icon ratio changes', () => {
    const fixture = createFixture();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');

    host.style.setProperty('aspect-ratio', '16 / 9');
    fixture.componentInstance.icon.set('account');
    detectHostChanges(fixture);
    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { account: { body: '<path d="Maccount"/>' } },
    });
    fixture.detectChanges();

    expect(host.style.getPropertyValue('aspect-ratio')).toBe('16 / 9');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
  });

  it('clears hydrated server host styles and restores consumer originals after dynamic sizes', () => {
    const fixture = TestBed.createComponent(HydratedSizedIconHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.width).toBe('');
    expect(host.style.height).toBe('');
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.hasAttribute('data-ngx-icon-host-styles')).toBeFalse();

    fixture.componentInstance.width.set(32);
    fixture.componentInstance.height.set(16);
    detectHostChanges(fixture);
    expect(host.style.width).toBe('32px');
    expect(host.style.height).toBe('16px');

    flushIcon(fixture);
    expect(host.style.width).toBe('32px');
    expect(host.style.height).toBe('16px');

    fixture.componentInstance.width.set(undefined);
    fixture.componentInstance.height.set(undefined);
    detectHostChanges(fixture);
    expect(host.style.width).toBe('');
    expect(host.style.height).toBe('');
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
  });

  it('restores encoded consumer inline originals after hydrating server-owned styles', () => {
    const fixture = TestBed.createComponent(HydratedOriginalStyleIconHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.width).toBe('100px');
    expect(host.style.height).toBe('50px');
    expect(host.hasAttribute('data-ngx-icon-host-styles')).toBeFalse();

    const dynamicFixture = TestBed.createComponent(HydratedOriginalDynamicIconHost);
    dynamicFixture.detectChanges();
    const dynamicHost =
      dynamicFixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(dynamicHost.style.width).toBe('24px');
    expect(dynamicHost.style.height).toBe('16px');
    expect(dynamicHost.hasAttribute('data-ngx-icon-host-styles')).toBeTrue();

    dynamicFixture.componentInstance.width.set(undefined);
    dynamicFixture.componentInstance.height.set(undefined);
    detectHostChanges(dynamicFixture);
    expect(dynamicHost.style.width).toBe('100px');
    expect(dynamicHost.style.height).toBe('50px');
    expect(dynamicHost.hasAttribute('data-ngx-icon-host-styles')).toBeFalse();
  });

  it('renders transferred icon data synchronously without a client request', () => {
    const transferState = TestBed.inject(TransferState);
    transferState.set(makeStateKey<Record<string, unknown>>('ngx-icons-extra.icon-data'), {
      [JSON.stringify(['mdi', 'home'])]: {
        body: '<path d="Mtransfer"/>',
        width: 24,
        height: 24,
        left: 0,
        top: 0,
        transform: { hFlip: false, vFlip: false, rotate: 0 },
      },
    });

    const fixture = createFixture();
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement | null;
    expect(component.error()).toBeNull();
    expect(component.svg()).not.toBeNull();
    expect(svg).not.toBeNull();
    expect(svg?.innerHTML).toContain('Mtransfer');

    jasmine.clock().tick(50);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');
  });

  it('sizes the host and svg from explicit pixel props', () => {
    const fixture = createFixture(24, 24);
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(getComputedStyle(host).width).toBe('24px');
    expect(getComputedStyle(host).height).toBe('24px');
    expect(getComputedStyle(svg).width).toBe('24px');
    expect(getComputedStyle(svg).height).toBe('24px');
  });

  it('resolves percentage props against the fixed consumer container without overflow', () => {
    const fixture = createFixture('100%', '100%');
    flushIcon(fixture);

    const container = fixture.nativeElement.querySelector('.icon-container') as HTMLElement;
    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    const containerRect = container.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();

    expect(getComputedStyle(host).width).toBe('200px');
    expect(getComputedStyle(host).height).toBe('100px');
    expect(getComputedStyle(svg).width).toBe('200px');
    expect(getComputedStyle(svg).height).toBe('100px');
    expect(svgRect.width).toBe(containerRect.width);
    expect(svgRect.height).toBe(containerRect.height);
  });

  it('treats static unitless width and height attributes as pixels', () => {
    const fixture = TestBed.createComponent(StaticSizeHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(host.style.width).toBe('24px');
    expect(host.style.height).toBe('24px');
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('height')).toBe('24');
    expect(getComputedStyle(host).width).toBe('24px');
    expect(getComputedStyle(host).height).toBe('24px');
    expect(getComputedStyle(svg).width).toBe('24px');
    expect(getComputedStyle(svg).height).toBe('24px');
  });

  it('treats unitless zero and decimal string dimensions as pixels', () => {
    const fixture = createFixture('0', '1.5');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(host.style.width).toBe('0px');
    expect(host.style.height).toBe('1.5px');
    expect(svg.getAttribute('width')).toBe('0');
    expect(svg.getAttribute('height')).toBe('1.5');
    expect(getComputedStyle(host).width).toBe('0px');
    expect(getComputedStyle(host).height).toBe('1.5px');
    expect(getComputedStyle(svg).width).toBe('0px');
    expect(getComputedStyle(svg).height).toBe('1.5px');
  });

  it('applies percentage dimensions once against the consumer container', () => {
    const fixture = createFixture('50%', '50%');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('100%');
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('50px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('50px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(100);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(50);
  });

  it('resolves percentage calc dimensions against the consumer container once', () => {
    const fixture = createFixture('calc(100% - 8px)', 'calc(100% - 16px)');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('100%');
    expect(getComputedStyle(host).width).toBe('192px');
    expect(getComputedStyle(host).height).toBe('84px');
    expect(getComputedStyle(svg).width).toBe('192px');
    expect(getComputedStyle(svg).height).toBe('84px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(192);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(84);
  });

  it('derives the missing dimension from the icon aspect ratio for single relative sizing', () => {
    const fixture = createFixture('50%', undefined);
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('100px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('100px');
  });

  it('fills the host when a CSS custom property resolves to a percentage', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.componentInstance.width = 'var(--icon-size)';
    (fixture.nativeElement as HTMLElement).style.setProperty('--icon-size', '50%');
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('100%');
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('100px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('100px');
    expect(Math.round(svg.getBoundingClientRect().width)).toBe(100);
    expect(Math.round(svg.getBoundingClientRect().height)).toBe(100);
  });

  it('aligns host dimensions with svg output when one dimension is auto', () => {
    const fixture = createFixture('48', 'auto');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('48');
    expect(svg.getAttribute('height')).toBe('24');
    expect(host.style.width).toBe('48px');
    expect(host.style.height).toBe('24px');
    expect(getComputedStyle(host).width).toBe('48px');
    expect(getComputedStyle(host).height).toBe('24px');
    expect(getComputedStyle(svg).width).toBe('48px');
    expect(getComputedStyle(svg).height).toBe('24px');
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    expect(svgRect.width).toBe(hostRect.width);
    expect(svgRect.height).toBe(hostRect.height);
  });

  it('matches host and svg dimensions for non-square icons with auto sizing', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.componentInstance.collection.set('fa');
    fixture.componentInstance.icon.set('align-left');
    fixture.componentInstance.width = '48';
    fixture.componentInstance.height = 'auto';
    fixture.detectChanges();
    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/fa.json').flush({
      prefix: 'fa',
      width: 1792,
      height: 1408,
      icons: { 'align-left': { body: '<path d="Malign"/>' } },
    });
    fixture.detectChanges();

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('48');
    expect(svg.getAttribute('height')).toBe('1408');
    expect(host.style.width).toBe('48px');
    expect(host.style.height).toBe('1408px');
    expect(getComputedStyle(host).width).toBe('48px');
    expect(getComputedStyle(host).height).toBe('1408px');
    expect(getComputedStyle(svg).width).toBe('48px');
    expect(getComputedStyle(svg).height).toBe('1408px');
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    expect(svgRect.width).toBe(hostRect.width);
    expect(svgRect.height).toBe(hostRect.height);
  });

  it('preserves auto height semantics when width is a percentage', () => {
    const fixture = createFixture('50%', 'auto');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('24');
    expect(host.style.width).toBe('50%');
    expect(host.style.height).toBe('24px');
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('24px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('24px');
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    expect(svgRect.width).toBe(hostRect.width);
    expect(svgRect.height).toBe(hostRect.height);
  });

  it('preserves auto height semantics when width is a CSS custom property', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.componentInstance.width = 'var(--icon-size)';
    fixture.componentInstance.height = 'auto';
    (fixture.nativeElement as HTMLElement).style.setProperty('--icon-size', '50%');
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('24');
    expect(host.style.width).toBe('var(--icon-size)');
    expect(host.style.height).toBe('24px');
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('24px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('24px');
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    expect(svgRect.width).toBe(hostRect.width);
    expect(svgRect.height).toBe(hostRect.height);
  });

  it('preserves explicit height when width is relative', () => {
    const fixture = createFixture('50%', '48');
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg.getAttribute('width')).toBe('100%');
    expect(svg.getAttribute('height')).toBe('48');
    expect(host.style.width).toBe('50%');
    expect(host.style.height).toBe('48px');
    expect(getComputedStyle(host).width).toBe('100px');
    expect(getComputedStyle(host).height).toBe('48px');
    expect(getComputedStyle(svg).width).toBe('100px');
    expect(getComputedStyle(svg).height).toBe('48px');
  });

  it('renders an empty icon body as a blank svg without errors', () => {
    const fixture = createFixture(24, 24);
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;
    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '' } },
    });
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement | null;
    expect(component.error()).toBeNull();
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('width')).toBe('24');
    expect(svg?.getAttribute('height')).toBe('24');
    expect(svg?.innerHTML).toBe('');
  });

  it('reuses the in-flight request across rapid option changes', () => {
    const fixture = createFixture();
    const component = fixture.debugElement.query(By.directive(NgxIcon))
      .componentInstance as NgxIcon;

    jasmine.clock().tick(10);
    fixture.componentInstance.color = '#ff0000';
    detectHostChanges(fixture);
    fixture.componentInstance.width = 32;
    detectHostChanges(fixture);

    jasmine.clock().tick(40);
    const request = httpMock.expectOne(
      (req) => req.url === 'https://api.iconify.design/mdi.json',
    );

    fixture.componentInstance.rotate = '90deg';
    detectHostChanges(fixture);
    jasmine.clock().tick(50);
    httpMock.expectNone((req) => req.url === 'https://api.iconify.design/mdi.json');

    request.flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path fill="currentColor" d="Mhome"/>' } },
    });
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('ngx-icon svg') as SVGSVGElement;
    expect(svg).not.toBeNull();
    expect(component.error()).toBeNull();
    expect(svg.getAttribute('width')).toBe('32');
    expect(svg.getAttribute('height')).toBe('32');
    expect(svg.innerHTML).toContain('fill="#ff0000"');
    expect(svg.innerHTML).toContain('rotate(90');
  });
});

describe('NgxIcon on the server', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    jasmine.clock().install();
    await TestBed.configureTestingModule({
      imports: [
        TestHost,
        CssSingleAxisSizedIconHost,
        CssAspectRatioIconHost,
        InlineAspectRatioIconHost,
      ],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jasmine.clock().uninstall();
  });

  function flushIcon<T>(fixture: ComponentFixture<T>): void {
    jasmine.clock().tick(50);
    httpMock.expectOne((req) => req.url === 'https://api.iconify.design/mdi.json').flush({
      prefix: 'mdi',
      width: 24,
      height: 24,
      icons: { home: { body: '<path d="Mhome"/>' } },
    });
    fixture.detectChanges();
  }

  it('does not serialize a derived inline aspect-ratio over consumer class CSS', () => {
    const fixture = TestBed.createComponent(CssAspectRatioIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.getAttribute('style') ?? '').not.toMatch(/(?:^|;)\s*aspect-ratio\s*:/);
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(18);
  });

  it('derives single-axis CSS aspect-ratio through the cascade without inline aspect-ratio', () => {
    const fixture = TestBed.createComponent(CssSingleAxisSizedIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.getAttribute('style') ?? '').not.toMatch(/(?:^|;)\s*aspect-ratio\s*:/);
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('24/24');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(32);
    expect(host.hasAttribute('data-ngx-icon-host-styles')).toBeFalse();
  });

  it('preserves consumer inline aspect-ratio on the server', () => {
    const fixture = TestBed.createComponent(InlineAspectRatioIconHost);
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('16 / 9');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('24 / 24');
    expect(getComputedStyle(host).aspectRatio.replace(/\s+/g, '')).toBe('16/9');
    expect(Math.round(host.getBoundingClientRect().height)).toBe(18);
  });

  it('still applies explicit prop-based sizing', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.componentInstance.width = 24;
    fixture.componentInstance.height = 24;
    fixture.detectChanges();
    flushIcon(fixture);

    const host = fixture.nativeElement.querySelector('ngx-icon') as HTMLElement;
    expect(host.style.width).toBe('24px');
    expect(host.style.height).toBe('24px');
    expect(host.style.getPropertyValue('aspect-ratio')).toBe('');
    expect(host.style.getPropertyValue('--ngx-icon-aspect-ratio')).toBe('');
  });
});

import { ClipboardService } from './clipboard.service';

describe('ClipboardService', () => {
  let service: ClipboardService;
  let originalDescriptor: PropertyDescriptor | undefined;

  function stubClipboard(value: unknown): void {
    Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
  }

  beforeEach(() => {
    service = new ClipboardService();
    originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  });

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalDescriptor);
    }
  });

  it('returns true when the clipboard write succeeds', async () => {
    const writeText = jasmine
      .createSpy<(text: string) => Promise<void>>('writeText')
      .and.resolveTo(undefined);
    stubClipboard({ writeText });

    await expectAsync(service.copy('mdi:home')).toBeResolvedTo(true);
    expect(writeText).toHaveBeenCalledWith('mdi:home');
  });

  it('returns false when the clipboard write rejects', async () => {
    const writeText = jasmine
      .createSpy<(text: string) => Promise<void>>('writeText')
      .and.rejectWith(new Error('NotAllowedError'));
    stubClipboard({ writeText });

    await expectAsync(service.copy('mdi:home')).toBeResolvedTo(false);
  });

  it('returns false when the clipboard API is unavailable', async () => {
    stubClipboard(undefined);

    await expectAsync(service.copy('mdi:home')).toBeResolvedTo(false);
  });
});

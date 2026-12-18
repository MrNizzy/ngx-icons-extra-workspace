import { isCommercialAllowed, requiresAttribution } from './license-utils';

describe('license-utils', () => {
  it('detects non-commercial and attribution from SPDX tokens', () => {
    const details = { license: { title: 'CC BY-NC-SA', spdx: 'CC-BY-NC-SA-4.0' } };

    expect(isCommercialAllowed(details)).toBeFalse();
    expect(requiresAttribution(details)).toBeTrue();
  });

  it('allows commercial use for MIT without attribution', () => {
    const details = { license: { title: 'MIT License', spdx: 'MIT' } };

    expect(isCommercialAllowed(details)).toBeTrue();
    expect(requiresAttribution(details)).toBeFalse();
  });

  it('does not match NC as a substring of a larger token', () => {
    expect(
      isCommercialAllowed({ license: { title: 'ExampleNC License', spdx: 'EXAMPLENC' } }),
    ).toBeTrue();
    expect(
      isCommercialAllowed({ license: { title: 'ExampleNC License', spdx: 'EXAMPLE-NC' } }),
    ).toBeFalse();
  });

  it('requires attribution when the title says Attribution', () => {
    const details = { license: { title: 'Creative Commons Attribution 4.0' } };

    expect(requiresAttribution(details)).toBeTrue();
    expect(isCommercialAllowed(details)).toBeTrue();
  });

  it('falls back safely when there is no license text', () => {
    expect(isCommercialAllowed({})).toBeTrue();
    expect(requiresAttribution({})).toBeFalse();
  });
});

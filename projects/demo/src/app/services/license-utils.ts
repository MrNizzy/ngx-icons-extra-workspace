export interface LicenseLike {
  license?: {
    title?: string;
    spdx?: string;
  } | null;
}

function licenseTokens(details: LicenseLike): Set<string> {
  const text = `${details.license?.spdx ?? ''} ${details.license?.title ?? ''}`.toUpperCase();
  return new Set(text.match(/[A-Z0-9]+/g) ?? []);
}

export function isCommercialAllowed(details: LicenseLike): boolean {
  const tokens = licenseTokens(details);
  if (!tokens.size) {
    return true;
  }
  return !tokens.has('NC') && !tokens.has('NONCOMMERCIAL');
}

export function requiresAttribution(details: LicenseLike): boolean {
  const tokens = licenseTokens(details);
  return tokens.has('BY') || tokens.has('ATTRIBUTION');
}

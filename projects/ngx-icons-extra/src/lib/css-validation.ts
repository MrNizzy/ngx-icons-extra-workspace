const SAFE_CSS_MAX_LENGTH = 256;
const SAFE_CSS_FORBIDDEN_PATTERN = /[\u0000-\u001f\u007f"'`;<>\\{}]/;
const SAFE_CSS_TOKEN_CHARACTER = /[0-9a-zA-Z%.#,/+\-_\s*]/;
const SAFE_CSS_IDENTIFIER_START = /[a-zA-Z-]/;
const SAFE_CSS_IDENTIFIER_CHARACTER = /[a-zA-Z0-9_-]/;
const SAFE_CSS_FUNCTION_START = /^([a-zA-Z-][a-zA-Z0-9_-]*)\(/;
const SAFE_CSS_HEX_COLOR_PATTERN = /^#[0-9a-f]{3,8}$/i;
const SAFE_CSS_NAMED_COLOR_PATTERN = /^[a-z]+$/i;
const SAFE_CSS_LENGTH_PATTERN =
  /^(?:(?:\d+(?:\.\d+)?|\.\d+)(?:%|em|rem|px|ex|ch|cap|ic|rex|rch|ric|rcap|lh|rlh|vw|vh|vmin|vmax|vb|vi|svw|svh|svmin|svmax|svi|svb|lvw|lvh|lvmin|lvmax|lvi|lvb|dvw|dvh|dvmin|dvmax|dvi|dvb|cqw|cqh|cqmin|cqmax|cqi|cqb|pt|pc|in|cm|mm|q)?)$/i;
const SAFE_CSS_VAR_PATTERN = /^--[a-z0-9_-]+(?:\s*,[\s\S]+)?$/i;
const UNSET_DIMENSION_KEYWORDS = new Set(['unset', 'undefined', 'none']);
const AUTO_DIMENSION_KEYWORD = 'auto';
const FORBIDDEN_CSS_IDENTIFIERS = new Set([
  'url',
  'expression',
  'javascript',
  'behavior',
  '-moz-binding',
]);

const COLOR_FUNCTIONS: ReadonlySet<string> = new Set([
  'rgb',
  'rgba',
  'hsl',
  'hsla',
  'hwb',
  'oklch',
  'oklab',
  'lab',
  'lch',
  'color',
  'color-mix',
  'light-dark',
  'contrast-color',
  'var',
]);

const DIMENSION_FUNCTIONS: ReadonlySet<string> = new Set([
  'calc',
  'min',
  'max',
  'clamp',
  'env',
  'var',
]);

function isSafeCssFunctionExpression(value: string, allowedFunctions: ReadonlySet<string>): boolean {
  if (!value || value.length > SAFE_CSS_MAX_LENGTH) {
    return false;
  }
  if (SAFE_CSS_FORBIDDEN_PATTERN.test(value)) {
    return false;
  }

  const rootMatch = SAFE_CSS_FUNCTION_START.exec(value);
  if (!rootMatch) {
    return false;
  }
  const rootName = rootMatch[1].toLowerCase();
  if (!allowedFunctions.has(rootName)) {
    return false;
  }

  let index = rootMatch[0].length;
  const rootContentStart = index;

  const parseValue = (expectClosingParenthesis: boolean): boolean => {
    let hasToken = false;

    while (index < value.length) {
      const char = value[index];

      if (char === ')') {
        if (!expectClosingParenthesis) {
          return false;
        }
        index += 1;
        return hasToken;
      }

      if (char === '(') {
        index += 1;
        if (!parseValue(true)) {
          return false;
        }
        hasToken = true;
        continue;
      }

      if (SAFE_CSS_IDENTIFIER_START.test(char)) {
        const start = index;
        index += 1;
        while (index < value.length && SAFE_CSS_IDENTIFIER_CHARACTER.test(value[index])) {
          index += 1;
        }
        const identifier = value.slice(start, index).toLowerCase();

        if (value[index] === '(') {
          if (!allowedFunctions.has(identifier)) {
            return false;
          }
          index += 1;
          const contentStart = index;
          if (!parseValue(true)) {
            return false;
          }
          const content = value.slice(contentStart, index - 1).trim();
          if (identifier === 'var' && !SAFE_CSS_VAR_PATTERN.test(content)) {
            return false;
          }
          hasToken = true;
        } else {
          if (FORBIDDEN_CSS_IDENTIFIERS.has(identifier)) {
            return false;
          }
          hasToken = true;
        }
        continue;
      }

      if (SAFE_CSS_TOKEN_CHARACTER.test(char)) {
        if (!/\s/.test(char)) {
          hasToken = true;
        }
        index += 1;
        continue;
      }

      return false;
    }

    return !expectClosingParenthesis && hasToken;
  };

  if (!parseValue(true)) {
    return false;
  }
  if (value.slice(index).trim().length > 0) {
    return false;
  }
  if (rootName === 'var') {
    const content = value.slice(rootContentStart, index - 1).trim();
    if (!SAFE_CSS_VAR_PATTERN.test(content)) {
      return false;
    }
  }
  return true;
}

export function normalizeCssColor(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > SAFE_CSS_MAX_LENGTH) {
    return null;
  }
  if (SAFE_CSS_HEX_COLOR_PATTERN.test(trimmed)) {
    return trimmed;
  }
  if (
    SAFE_CSS_NAMED_COLOR_PATTERN.test(trimmed) &&
    !FORBIDDEN_CSS_IDENTIFIERS.has(trimmed.toLowerCase())
  ) {
    return trimmed;
  }
  return isSafeCssFunctionExpression(trimmed, COLOR_FUNCTIONS) ? trimmed : null;
}

export function isSafeCssDimensionValue(value: string): boolean {
  if (!value || value.length > SAFE_CSS_MAX_LENGTH) {
    return false;
  }
  if (SAFE_CSS_LENGTH_PATTERN.test(value)) {
    return true;
  }
  return isSafeCssFunctionExpression(value, DIMENSION_FUNCTIONS);
}

export function normalizeCssDimension(value: unknown): string | number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const normalizedKeyword = trimmed.toLowerCase();
  if (
    UNSET_DIMENSION_KEYWORDS.has(normalizedKeyword) ||
    normalizedKeyword === AUTO_DIMENSION_KEYWORD
  ) {
    return normalizedKeyword;
  }
  return isSafeCssDimensionValue(trimmed) ? trimmed : null;
}

export function isUnsetDimensionKeyword(value: unknown): boolean {
  return typeof value === 'string' && UNSET_DIMENSION_KEYWORDS.has(value.toLowerCase());
}

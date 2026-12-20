const SAFE_SVG_TAGS: ReadonlySet<string> = new Set([
  'path',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'rect',
  'g',
  'defs',
  'use',
  'symbol',
  'mask',
  'clippath',
  'lineargradient',
  'radialgradient',
  'stop',
  'pattern',
  'filter',
  'feblend',
  'fecolormatrix',
  'fecomponenttransfer',
  'fecomposite',
  'feconvolvematrix',
  'fediffuselighting',
  'fedisplacementmap',
  'fedistantlight',
  'fedropshadow',
  'feflood',
  'fefunca',
  'fefuncb',
  'fefuncg',
  'fefuncr',
  'fegaussianblur',
  'femerge',
  'femergenode',
  'femorphology',
  'feoffset',
  'fepointlight',
  'fespecularlighting',
  'fespotlight',
  'fetile',
  'feturbulence',
  'animate',
  'animatecolor',
  'animatetransform',
  'animatemotion',
  'mpath',
  'set',
  'view',
  'title',
  'desc',
  'text',
  'tspan',
  'style',
  'marker',
  'image',
]);

const FORBIDDEN_SVG_TAGS: ReadonlySet<string> = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'frame',
  'frameset',
]);

const SAFE_SVG_ATTRIBUTES: ReadonlySet<string> = new Set([
  'id',
  'd',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'transform',
  'x',
  'y',
  'width',
  'height',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'viewbox',
  'preserveaspectratio',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'fx',
  'fy',
  'fr',
  'mask',
  'maskunits',
  'maskcontentunits',
  'clip-path',
  'clippathunits',
  'clip-rule',
  'filter',
  'filterunits',
  'primitiveunits',
  'color-interpolation-filters',
  'in',
  'in2',
  'result',
  'stddeviation',
  'mode',
  'values',
  'type',
  'tablevalues',
  'slope',
  'intercept',
  'amplitude',
  'exponent',
  'basefrequency',
  'numoctaves',
  'seed',
  'stitchtiles',
  'scale',
  'xchannelselector',
  'ychannelselector',
  'radius',
  'k1',
  'k2',
  'k3',
  'k4',
  'surfacescale',
  'specularconstant',
  'specularexponent',
  'diffuseconstant',
  'kernelmatrix',
  'kernelunitlength',
  'targetx',
  'targety',
  'edgemode',
  'preservealpha',
  'operator',
  'flood-color',
  'flood-opacity',
  'lighting-color',
  'solid-color',
  'markerwidth',
  'markerheight',
  'markerunits',
  'refx',
  'refy',
  'orient',
  'marker-start',
  'marker-mid',
  'marker-end',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'baseline-shift',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'letter-spacing',
  'word-spacing',
  'text-decoration',
  'writing-mode',
  'dx',
  'dy',
  'rotate',
  'textlength',
  'lengthadjust',
  'pathlength',
  'href',
  'xlink:href',
  'attributename',
  'attributetype',
  'from',
  'to',
  'by',
  'dur',
  'begin',
  'end',
  'repeatcount',
  'repeatdur',
  'restart',
  'calcmode',
  'keytimes',
  'keysplines',
  'keypoints',
  'additive',
  'accumulate',
  'disable',
  'min',
  'max',
  'origin',
  'path',
  'autoreverse',
  'patternunits',
  'patterncontentunits',
  'patterntransform',
  'display',
  'visibility',
  'paint-order',
  'color',
  'vector-effect',
  'transform-origin',
  'transform-box',
  'shape-rendering',
  'text-rendering',
  'image-rendering',
  'color-rendering',
  'color-interpolation',
  'xml:space',
  'xml:lang',
  'role',
  'focusable',
  'overflow',
  'isolation',
  'mix-blend-mode',
  'marker',
  'mask-type',
  'zoomandpan',
  'viewtarget',
]);

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';
const SAFE_STYLE_PROPERTIES: ReadonlySet<string> = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'color',
  'display',
  'visibility',
  'paint-order',
  'stop-color',
  'stop-opacity',
  'flood-color',
  'flood-opacity',
  'lighting-color',
  'solid-color',
  'mask',
  'mask-type',
  'clip-path',
  'clip-rule',
  'filter',
  'marker',
  'marker-start',
  'marker-mid',
  'marker-end',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'baseline-shift',
  'letter-spacing',
  'word-spacing',
  'text-decoration',
  'writing-mode',
  'transform',
  'transform-origin',
  'transform-box',
  'vector-effect',
  'shape-rendering',
  'text-rendering',
  'image-rendering',
  'color-rendering',
  'color-interpolation',
  'color-interpolation-filters',
  'isolation',
  'mix-blend-mode',
  'overflow',
  'pointer-events',
]);
const NON_STYLESHEET_STYLE_PROPERTIES: ReadonlySet<string> = new Set([
  'display',
  'visibility',
  'transform',
  'transform-origin',
  'transform-box',
  'pointer-events',
  'overflow',
  'isolation',
  'mix-blend-mode',
]);
const SAFE_STYLESHEET_PROPERTIES: ReadonlySet<string> = new Set(
  [...SAFE_STYLE_PROPERTIES].filter(
    (property) => !NON_STYLESHEET_STYLE_PROPERTIES.has(property),
  ),
);
const SAFE_CSS_PROPERTY_PATTERN = /^[a-z-]+$/;
const SAFE_CSS_VALUE_PATTERN = /^[A-Za-z0-9#%.,()+\-_\s'/!]+$/;
const SAFE_CSS_FORBIDDEN_FUNCTION_PATTERN =
  /\b(?:expression|image-set|cross-fade|src)\s*\(/i;
const LOCAL_URL_OCCURRENCE_PATTERN =
  /url\(\s*(['"]?)#[A-Za-z0-9_.:-]+\1\s*\)/gi;
const DANGEROUS_CSS_PROPERTIES: ReadonlySet<string> = new Set([
  'behavior',
  '-moz-binding',
]);
const MASK_TYPE_VALUE_PATTERN = /^(?:alpha|luminance)$/i;
const TAG_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9:-]*$/;
const ATTR_NAME_PATTERN = /^[A-Za-z_:][A-Za-z0-9:._-]*$/;
const SAFE_ID_PATTERN = /^[A-Za-z0-9_.:-]+$/;
const LOCAL_FRAGMENT_PATTERN = /^#[A-Za-z0-9_.:-]+$/;
const LOCAL_URL_PATTERN = /^url\(\s*(['"]?)#[A-Za-z0-9_.:-]+\1\s*\)$/i;
const MALFORMED_LOCAL_URL_PATTERN = /^url\(\s*(['"]?)#[A-Za-z0-9_.:-]+\1\s*$/i;
const URL_FUNCTION_PATTERN = /\burl\s*\(/i;
const FORBIDDEN_VALUE_PATTERN =
  /(?:javascript:|vbscript:|data:|expression\s*\(|@import|behavior\s*:|-moz-binding)/i;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const VALID_ENTITY_PATTERN = /&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g;
const ANIMATION_UNSAFE_TARGETS: ReadonlySet<string> = new Set([
  'id',
  'href',
  'xlink:href',
  'style',
]);

function unsafeBodyError(): Error {
  return new Error('Unsafe or invalid SVG body');
}

function serializeAttribute(name: string, value: string): string {
  const escaped = value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `${name}="${escaped}"`;
}

function isWhitespace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r';
}

function decodeAttributeEntities(value: string): string | null {
  if (!value.includes('&')) {
    return value;
  }

  const remaining = value.replace(VALID_ENTITY_PATTERN, '');
  if (remaining.includes('&')) {
    return null;
  }

  let invalid = false;
  const decoded = value.replace(VALID_ENTITY_PATTERN, (entity: string) => {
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
    const codePoint = Number.parseInt(entity.slice(isHex ? 3 : 2, -1), isHex ? 16 : 10);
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

function containsDangerousCss(value: string): boolean {
  if (
    CONTROL_CHARACTER_PATTERN.test(value) ||
    value.includes('\\') ||
    value.includes('<')
  ) {
    return true;
  }
  const compact = value.replace(/\s+/g, '').toLowerCase();
  if (FORBIDDEN_VALUE_PATTERN.test(compact)) {
    return true;
  }
  if (SAFE_CSS_FORBIDDEN_FUNCTION_PATTERN.test(value)) {
    return true;
  }
  const withoutLocalUrls = value.replace(LOCAL_URL_OCCURRENCE_PATTERN, '');
  return URL_FUNCTION_PATTERN.test(withoutLocalUrls);
}

function hasBalancedParentheses(value: string): boolean {
  let depth = 0;
  for (const char of value) {
    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
      if (depth < 0) {
        return false;
      }
    }
  }
  return depth === 0;
}

function isSafeStyleValue(property: string, value: string): boolean {
  if (!value || value.length > 512) {
    return false;
  }
  if (containsDangerousCss(value)) {
    return false;
  }
  if (property === 'mask-type') {
    return MASK_TYPE_VALUE_PATTERN.test(value);
  }
  return (
    SAFE_CSS_VALUE_PATTERN.test(value) && hasBalancedParentheses(value)
  );
}

interface CssDeclaration {
  property: string;
  value: string;
  important: boolean;
}

interface CompoundSelector {
  tag: string | null;
  id: string | null;
  classes: string[];
}

interface ParsedStyleSelector {
  parts: CompoundSelector[];
}

interface ParsedStyleRule {
  selectors: ParsedStyleSelector[];
  declarations: CssDeclaration[];
}

const IMPORTANT_SUFFIX_PATTERN = /\s*!\s*important\s*$/i;

function parseSanitizedCssDeclarations(
  value: string,
  allowedProperties: ReadonlySet<string>,
): CssDeclaration[] {
  if (containsDangerousCss(value)) {
    throw unsafeBodyError();
  }

  const kept: CssDeclaration[] = [];
  for (const declaration of value.split(';')) {
    const trimmed = declaration.trim();
    if (!trimmed) {
      continue;
    }
    const colonIndex = trimmed.indexOf(':');
    if (colonIndex <= 0) {
      continue;
    }
    const property = trimmed.slice(0, colonIndex).trim().toLowerCase();
    const rawValue = trimmed.slice(colonIndex + 1).trim();
    const important = IMPORTANT_SUFFIX_PATTERN.test(rawValue);
    const propertyValue = important
      ? rawValue.replace(IMPORTANT_SUFFIX_PATTERN, '').trim()
      : rawValue;
    if (containsDangerousCss(property) || DANGEROUS_CSS_PROPERTIES.has(property)) {
      throw unsafeBodyError();
    }
    if (
      !SAFE_CSS_PROPERTY_PATTERN.test(property) ||
      !allowedProperties.has(property) ||
      !isSafeStyleValue(property, propertyValue)
    ) {
      continue;
    }
    kept.push({ property, value: propertyValue, important });
  }
  return kept;
}

function formatCssDeclaration(declaration: CssDeclaration): string {
  return `${declaration.property}:${declaration.value}${declaration.important ? '!important' : ''}`;
}

function sanitizeCssDeclarations(value: string): string {
  return parseSanitizedCssDeclarations(value, SAFE_STYLE_PROPERTIES)
    .map(formatCssDeclaration)
    .join(';');
}

function parseCompoundSelector(selector: string): CompoundSelector | null {
  if (!selector) {
    return null;
  }
  let index = 0;
  let tag: string | null = null;
  let id: string | null = null;
  const classes: string[] = [];

  if (/[A-Za-z]/.test(selector[index])) {
    const start = index;
    index += 1;
    while (index < selector.length && /[A-Za-z0-9_-]/.test(selector[index])) {
      index += 1;
    }
    tag = selector.slice(start, index).toLowerCase();
  }

  while (index < selector.length) {
    const marker = selector[index];
    index += 1;
    if (index >= selector.length) {
      return null;
    }
    const start = index;
    if (marker === '#') {
      if (id !== null || !/[A-Za-z0-9_]/.test(selector[index])) {
        return null;
      }
      index += 1;
      while (index < selector.length && /[A-Za-z0-9_-]/.test(selector[index])) {
        index += 1;
      }
      id = selector.slice(start, index);
    } else if (marker === '.') {
      if (!/[A-Za-z_]/.test(selector[index])) {
        return null;
      }
      index += 1;
      while (index < selector.length && /[A-Za-z0-9_-]/.test(selector[index])) {
        index += 1;
      }
      classes.push(selector.slice(start, index));
    } else {
      return null;
    }
  }

  if (tag === null && id === null && classes.length === 0) {
    return null;
  }
  return { tag, id, classes };
}

function parseStyleSelector(selector: string): ParsedStyleSelector | null {
  const tokens = selector.trim().split(/\s+/);
  if (tokens.length === 0 || tokens[0] === '') {
    return null;
  }
  const parts: CompoundSelector[] = [];
  for (const token of tokens) {
    const compound = parseCompoundSelector(token);
    if (compound === null) {
      return null;
    }
    parts.push(compound);
  }
  return { parts };
}

function findMatchingCssBrace(css: string, openIndex: number): number {
  let depth = 0;
  for (let index = openIndex; index < css.length; index += 1) {
    if (css[index] === '{') {
      depth += 1;
    } else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
}

function skipCssAtRule(css: string, start: number): number {
  let quote: string | null = null;
  let parenthesisDepth = 0;
  for (let index = start; index < css.length; index += 1) {
    const char = css[index];
    if (quote !== null) {
      if (char === quote) {
        quote = null;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '(') {
      parenthesisDepth += 1;
      continue;
    }
    if (char === ')') {
      parenthesisDepth = Math.max(0, parenthesisDepth - 1);
      continue;
    }
    if (parenthesisDepth > 0) {
      continue;
    }
    if (char === ';') {
      return index + 1;
    }
    if (char === '{') {
      const close = findMatchingCssBrace(css, index);
      return close === -1 ? css.length : close + 1;
    }
  }
  return css.length;
}

function parseStyleBlocks(cssBlocks: string[]): ParsedStyleRule[] {
  const rules: ParsedStyleRule[] = [];
  for (const rawCss of cssBlocks) {
    const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');
    let index = 0;
    while (index < css.length) {
      while (
        index < css.length &&
        (/\s/.test(css[index]) || css[index] === ';')
      ) {
        index += 1;
      }
      if (index >= css.length) {
        break;
      }
      if (css[index] === '@') {
        index = skipCssAtRule(css, index + 1);
        continue;
      }

      const openBrace = css.indexOf('{', index);
      if (openBrace === -1) {
        break;
      }
      const prelude = css.slice(index, openBrace).trim();
      const closeBrace = findMatchingCssBrace(css, openBrace);
      if (closeBrace === -1) {
        break;
      }
      index = closeBrace + 1;
      if (
        !prelude ||
        prelude.includes('@') ||
        prelude.includes('{') ||
        prelude.includes('}')
      ) {
        continue;
      }

      const declarationsText = css.slice(openBrace + 1, closeBrace);
      if (declarationsText.includes('{') || declarationsText.includes('}')) {
        continue;
      }
      const selectors = prelude
        .split(',')
        .map((selector) => parseStyleSelector(selector.trim()))
        .filter((selector): selector is ParsedStyleSelector => selector !== null);
      if (selectors.length === 0) {
        continue;
      }
      const declarations = parseSanitizedCssDeclarations(
        declarationsText,
        SAFE_STYLESHEET_PROPERTIES,
      );
      if (declarations.length === 0) {
        continue;
      }
      rules.push({ selectors, declarations });
    }
  }
  return rules;
}

function sanitizeAttributeValue(name: string, value: string): string | null {
  const normalizedName = name.toLowerCase();
  if (normalizedName.startsWith('on')) {
    throw unsafeBodyError();
  }

  const decoded = decodeAttributeEntities(value);
  if (decoded === null) {
    throw unsafeBodyError();
  }
  if (decoded.includes('<') || decoded.includes('>') || CONTROL_CHARACTER_PATTERN.test(decoded)) {
    throw unsafeBodyError();
  }

  const trimmed = decoded.trim();
  const compact = trimmed.replace(/\s+/g, '').toLowerCase();
  if (FORBIDDEN_VALUE_PATTERN.test(compact) || decoded.includes('\\')) {
    throw unsafeBodyError();
  }

  if (normalizedName === 'class') {
    return null;
  }

  if (normalizedName === 'xmlns' || normalizedName === 'xmlns:xlink') {
    const expectedNamespace =
      normalizedName === 'xmlns' ? SVG_NAMESPACE : XLINK_NAMESPACE;
    if (trimmed !== expectedNamespace) {
      throw unsafeBodyError();
    }
    return null;
  }
  if (normalizedName.startsWith('xmlns:')) {
    throw unsafeBodyError();
  }

  if (normalizedName === 'style') {
    const sanitizedStyle = sanitizeCssDeclarations(decoded);
    return sanitizedStyle.length > 0 ? sanitizedStyle : null;
  }

  if (URL_FUNCTION_PATTERN.test(decoded) && !LOCAL_URL_PATTERN.test(trimmed)) {
    if (MALFORMED_LOCAL_URL_PATTERN.test(trimmed)) {
      return null;
    }
    throw unsafeBodyError();
  }

  const isAriaAttribute = /^aria-[a-z-]+$/.test(normalizedName);
  if (!SAFE_SVG_ATTRIBUTES.has(normalizedName) && !isAriaAttribute) {
    return null;
  }

  if (normalizedName === 'id') {
    if (!SAFE_ID_PATTERN.test(trimmed)) {
      throw unsafeBodyError();
    }
    return value;
  }

  if (normalizedName === 'href' || normalizedName === 'xlink:href') {
    if (!LOCAL_FRAGMENT_PATTERN.test(trimmed)) {
      throw unsafeBodyError();
    }
    return value;
  }

  if (normalizedName === 'attributename') {
    if (
      !SAFE_SVG_ATTRIBUTES.has(trimmed.toLowerCase()) ||
      ANIMATION_UNSAFE_TARGETS.has(trimmed.toLowerCase())
    ) {
      throw unsafeBodyError();
    }
  }
  return value;
}

interface ParsedOpeningTag {
  name: string;
  nextIndex: number;
  selfClosing: boolean;
  tag: string;
  id: string | null;
  classes: string[];
  inlineDeclarations: CssDeclaration[];
  ignored: boolean;
}

interface ParsedTagSegment {
  tag: string;
  name: string;
  id: string | null;
  classes: string[];
  inlineDeclarations: CssDeclaration[];
  parent: ParsedTagSegment | null;
}

function parseOpeningTag(body: string, start: number): ParsedOpeningTag {
  let index = start + 1;
  if (index >= body.length || !/[A-Za-z]/.test(body[index])) {
    throw unsafeBodyError();
  }
  const nameStart = index;
  index += 1;
  while (index < body.length && /[A-Za-z0-9:_-]/.test(body[index])) {
    index += 1;
  }
  const name = body.slice(nameStart, index);
  if (!TAG_NAME_PATTERN.test(name)) {
    throw unsafeBodyError();
  }
  const normalizedName = name.toLowerCase();
  if (FORBIDDEN_SVG_TAGS.has(normalizedName)) {
    throw unsafeBodyError();
  }
  const ignored = !SAFE_SVG_TAGS.has(normalizedName);

  const keptParts: string[] = [`<${name}`];
  const seenAttributes = new Set<string>();
  let id: string | null = null;
  const classes: string[] = [];
  const inlineDeclarations: CssDeclaration[] = [];
  while (index < body.length) {
    const whitespaceStart = index;
    while (index < body.length && isWhitespace(body[index])) {
      index += 1;
    }
    const whitespace = body.slice(whitespaceStart, index);
    if (index >= body.length) {
      throw unsafeBodyError();
    }
    if (body[index] === '>') {
      return {
        name: normalizedName,
        nextIndex: index + 1,
        selfClosing: false,
        tag: `${keptParts.join('')}${whitespace}>`,
        id,
        classes,
        inlineDeclarations,
        ignored,
      };
    }
    if (body[index] === '/' && body[index + 1] === '>') {
      return {
        name: normalizedName,
        nextIndex: index + 2,
        selfClosing: true,
        tag: `${keptParts.join('')}${whitespace}/>`,
        id,
        classes,
        inlineDeclarations,
        ignored,
      };
    }
    if (body[index] === '<' || body[index] === '/') {
      throw unsafeBodyError();
    }

    const attributeStart = index;
    if (!/[A-Za-z_:]/.test(body[index])) {
      throw unsafeBodyError();
    }
    index += 1;
    while (index < body.length && /[A-Za-z0-9:._-]/.test(body[index])) {
      index += 1;
    }
    const attributeName = body.slice(attributeStart, index);
    if (!ATTR_NAME_PATTERN.test(attributeName)) {
      throw unsafeBodyError();
    }
    const attributeKey = attributeName.toLowerCase();
    if (seenAttributes.has(attributeKey)) {
      throw unsafeBodyError();
    }
    seenAttributes.add(attributeKey);

    while (index < body.length && isWhitespace(body[index])) {
      index += 1;
    }
    if (body[index] !== '=') {
      throw unsafeBodyError();
    }
    index += 1;
    while (index < body.length && isWhitespace(body[index])) {
      index += 1;
    }
    const quote = body[index];
    if (quote !== '"' && quote !== "'") {
      throw unsafeBodyError();
    }
    index += 1;
    const valueStart = index;
    while (index < body.length && body[index] !== quote) {
      if (body[index] === '<') {
        throw unsafeBodyError();
      }
      index += 1;
    }
    if (index >= body.length) {
      throw unsafeBodyError();
    }
    const valueEnd = index;
    const value = body.slice(valueStart, valueEnd);
    index = valueEnd + 1;
    if (ignored) {
      if (attributeKey.startsWith('on')) {
        throw unsafeBodyError();
      }
      continue;
    }
    const sanitizedValue = sanitizeAttributeValue(attributeName, value);
    if (attributeKey === 'id' && sanitizedValue !== null) {
      const decodedId = decodeAttributeEntities(value);
      id = decodedId === null ? null : decodedId.trim();
    }
    if (attributeKey === 'class') {
      const decoded = decodeAttributeEntities(value);
      if (decoded !== null) {
        for (const className of decoded.trim().split(/\s+/)) {
          if (className) {
            classes.push(className);
          }
        }
      }
      continue;
    }
    if (attributeKey === 'style') {
      if (sanitizedValue !== null) {
        inlineDeclarations.push(
          ...parseSanitizedCssDeclarations(sanitizedValue, SAFE_STYLE_PROPERTIES),
        );
      }
      continue;
    }
    if (sanitizedValue !== null) {
      if (sanitizedValue === value) {
        keptParts.push(whitespace, body.slice(attributeStart, index));
      } else {
        keptParts.push(whitespace, serializeAttribute(attributeName, sanitizedValue));
      }
    }
  }

  throw unsafeBodyError();
}

interface CssCascadeWinner {
  declaration: CssDeclaration;
  specificity: readonly [number, number, number, number];
  order: number;
}

function compareSpecificity(
  left: readonly [number, number, number, number],
  right: readonly [number, number, number, number],
): number {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] - right[index];
    }
  }
  return 0;
}

function selectorSpecificity(
  selector: ParsedStyleSelector,
): readonly [number, number, number, number] {
  let ids = 0;
  let classes = 0;
  let types = 0;
  for (const compound of selector.parts) {
    if (compound.id !== null) {
      ids += 1;
    }
    classes += compound.classes.length;
    if (compound.tag !== null) {
      types += 1;
    }
  }
  return [0, ids, classes, types];
}

function compoundSelectorMatches(
  compound: CompoundSelector,
  element: ParsedTagSegment,
): boolean {
  if (compound.tag !== null && compound.tag !== element.name) {
    return false;
  }
  if (compound.id !== null && compound.id !== element.id) {
    return false;
  }
  return compound.classes.every((className) => element.classes.includes(className));
}

function selectorMatchesElement(
  selector: ParsedStyleSelector,
  element: ParsedTagSegment,
): boolean {
  const lastIndex = selector.parts.length - 1;
  if (!compoundSelectorMatches(selector.parts[lastIndex], element)) {
    return false;
  }
  let ancestor = element.parent;
  for (let index = lastIndex - 1; index >= 0; index -= 1) {
    let matched = false;
    while (ancestor !== null) {
      if (compoundSelectorMatches(selector.parts[index], ancestor)) {
        matched = true;
        ancestor = ancestor.parent;
        break;
      }
      ancestor = ancestor.parent;
    }
    if (!matched) {
      return false;
    }
  }
  return true;
}

function resolveAppliedStyle(
  segment: ParsedTagSegment,
  rules: ParsedStyleRule[],
): string | null {
  const winners = new Map<string, CssCascadeWinner>();
  const propertyOrder: string[] = [];
  let declarationOrder = 0;
  const considerDeclaration = (
    declaration: CssDeclaration,
    specificity: readonly [number, number, number, number],
  ): void => {
    declarationOrder += 1;
    const candidate: CssCascadeWinner = {
      declaration,
      specificity,
      order: declarationOrder,
    };
    const current = winners.get(declaration.property);
    if (current === undefined) {
      propertyOrder.push(declaration.property);
      winners.set(declaration.property, candidate);
      return;
    }
    if (candidate.declaration.important !== current.declaration.important) {
      if (candidate.declaration.important) {
        winners.set(declaration.property, candidate);
      }
      return;
    }
    const specificityComparison = compareSpecificity(
      candidate.specificity,
      current.specificity,
    );
    if (
      specificityComparison > 0 ||
      (specificityComparison === 0 && candidate.order >= current.order)
    ) {
      winners.set(declaration.property, candidate);
    }
  };

  for (const rule of rules) {
    let matchedSpecificity: readonly [number, number, number, number] | null = null;
    for (const selector of rule.selectors) {
      if (!selectorMatchesElement(selector, segment)) {
        continue;
      }
      const specificity = selectorSpecificity(selector);
      if (
        matchedSpecificity === null ||
        compareSpecificity(specificity, matchedSpecificity) > 0
      ) {
        matchedSpecificity = specificity;
      }
    }
    for (const declaration of rule.declarations) {
      if (matchedSpecificity === null) {
        declarationOrder += 1;
        continue;
      }
      considerDeclaration(declaration, matchedSpecificity);
    }
  }
  for (const declaration of segment.inlineDeclarations) {
    considerDeclaration(declaration, [1, 0, 0, 0]);
  }
  if (winners.size === 0) {
    return null;
  }

  return propertyOrder
    .map((property) => formatCssDeclaration(winners.get(property)!.declaration))
    .join(';');
}

function applyStylesToTag(
  segment: ParsedTagSegment,
  rules: ParsedStyleRule[],
): string {
  if (segment.inlineDeclarations.length === 0 && rules.length === 0) {
    return segment.tag;
  }
  const style = resolveAppliedStyle(segment, rules);
  if (style === null) {
    return segment.tag;
  }
  const closeMatch = /(\s*)(\/?>)$/.exec(segment.tag);
  if (!closeMatch) {
    return segment.tag;
  }
  return `${segment.tag.slice(0, closeMatch.index)} ${serializeAttribute('style', style)}${closeMatch[2]}`;
}

export interface SanitizedSvgContent {
  body: string;
  rootStyle: string;
}

export function sanitizeSvgRootStyle(value: string): string {
  return parseSanitizedCssDeclarations(value, SAFE_STYLESHEET_PROPERTIES)
    .map(formatCssDeclaration)
    .join(';');
}

export function sanitizeSvgContent(body: string): SanitizedSvgContent {
  if (typeof body !== 'string') {
    throw unsafeBodyError();
  }
  if (body.trim().length === 0) {
    return { body: '', rootStyle: '' };
  }

  const stack: Array<{ name: string; element: ParsedTagSegment | null }> = [];
  const segments: Array<string | ParsedTagSegment> = [];
  const rootElement: ParsedTagSegment = {
    tag: '',
    name: 'svg',
    id: null,
    classes: [],
    inlineDeclarations: [],
    parent: null,
  };
  const cssBlocks: string[] = [];
  let index = 0;
  while (index < body.length) {
    const tagStart = body.indexOf('<', index);
    if (tagStart === -1) {
      break;
    }
    const text = body.slice(index, tagStart);
    const textParent = stack.length > 0 ? stack[stack.length - 1] : null;
    if (textParent === null || textParent.element !== null) {
      segments.push(text);
    }
    if (body.startsWith('<!--', tagStart)) {
      throw unsafeBodyError();
    }
    if (
      body.startsWith('<![CDATA[', tagStart) ||
      body.startsWith('<?', tagStart) ||
      body.startsWith('<!', tagStart)
    ) {
      throw unsafeBodyError();
    }
    if (body[tagStart + 1] === '/') {
      const end = body.indexOf('>', tagStart + 2);
      if (end === -1) {
        throw unsafeBodyError();
      }
      const closeName = body.slice(tagStart + 2, end).trim();
      if (!TAG_NAME_PATTERN.test(closeName)) {
        throw unsafeBodyError();
      }
      const normalizedCloseName = closeName.toLowerCase();
      if (FORBIDDEN_SVG_TAGS.has(normalizedCloseName)) {
        throw unsafeBodyError();
      }
      const frame = stack.pop();
      if (!frame || frame.name !== normalizedCloseName) {
        throw unsafeBodyError();
      }
      if (frame.element !== null) {
        segments.push(body.slice(tagStart, end + 1));
      }
      index = end + 1;
      continue;
    }

    const parsed = parseOpeningTag(body, tagStart);
    if (parsed.name === 'style') {
      if (parsed.selfClosing) {
        index = parsed.nextIndex;
        continue;
      }
      const closingPattern = /<\/style\s*>/gi;
      closingPattern.lastIndex = parsed.nextIndex;
      const closingMatch = closingPattern.exec(body);
      if (!closingMatch) {
        throw unsafeBodyError();
      }
      const cssContent = body.slice(parsed.nextIndex, closingMatch.index);
      if (cssContent.includes('<')) {
        throw unsafeBodyError();
      }
      cssBlocks.push(cssContent);
      index = closingMatch.index + closingMatch[0].length;
      continue;
    }
    if (parsed.ignored) {
      if (!parsed.selfClosing) {
        stack.push({ name: parsed.name, element: null });
      }
      index = parsed.nextIndex;
      continue;
    }
    let parent: ParsedTagSegment = rootElement;
    for (let stackIndex = stack.length - 1; stackIndex >= 0; stackIndex -= 1) {
      const candidate = stack[stackIndex].element;
      if (candidate !== null) {
        parent = candidate;
        break;
      }
    }
    const segment: ParsedTagSegment = {
      tag: parsed.tag,
      name: parsed.name,
      id: parsed.id,
      classes: parsed.classes,
      inlineDeclarations: parsed.inlineDeclarations,
      parent,
    };
    segments.push(segment);
    if (!parsed.selfClosing) {
      stack.push({ name: parsed.name, element: segment });
    }
    index = parsed.nextIndex;
  }

  if (stack.length > 0) {
    throw unsafeBodyError();
  }

  const rules = parseStyleBlocks(cssBlocks);
  const rootStyle = resolveAppliedStyle(rootElement, rules) ?? '';
  let result = '';
  for (const segment of segments) {
    result +=
      typeof segment === 'string' ? segment : applyStylesToTag(segment, rules);
  }
  result += body.slice(index);
  return { body: result, rootStyle };
}

export function sanitizeSvgBody(body: string): string {
  return sanitizeSvgContent(body).body;
}

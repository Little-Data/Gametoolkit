/**
 * Build a reverse lookup: theme component reference -> host tag name.
 *
 * Only lowercase, HTML-like keys are considered (`ol`, `li`, `code`, `a`,
 * `img`, `pre`, `details`, `h1`...). Capitalized theme components (`Head`,
 * `Details`, `admonition`, `mermaid`...) are left opaque on purpose.
 */
export function buildTypeMap(components) {
  const map = new Map();
  if (components && typeof components === 'object') {
    for (const tag of Object.keys(components)) {
      if (!/^[a-z][a-z0-9]*$/.test(tag)) {
        continue;
      }
      const value = components[tag];
      if (value && (typeof value === 'function' || typeof value === 'object')) {
        if (!map.has(value)) {
          map.set(value, tag);
        }
      }
    }
  }
  return map;
}

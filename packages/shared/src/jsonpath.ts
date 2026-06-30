/**
 * Minimal path resolution for Deskription `path` expressions.
 *
 * The spec defines paths as JSONPath (RFC 9535) but the bundled definitions
 * only use two forms (see `docs/concepts.md#paths`):
 *   - property access:        `metadata.name`
 *   - wildcard over an array:  `status.containerStatuses.*.restartCount`
 *
 * We support exactly those: dot-separated segments where `*` fans out over an
 * array (or the values of an object). The leading `$.` is optional. Resolution
 * always yields an array of matched values so callers can decide how to combine
 * them (e.g. `sum`). A path that matches nothing yields `[]`.
 */

export function resolveValues(resource: unknown, path: string): unknown[] {
  const normalized = path.replace(/^\$\.?/, '');
  if (normalized === '') {
    return resource === undefined ? [] : [resource];
  }
  const segments = normalized.split('.');
  let current: unknown[] = [resource];
  for (const segment of segments) {
    const next: unknown[] = [];
    for (const value of current) {
      if (value === undefined || value === null) {
        continue;
      }
      if (segment === '*') {
        if (Array.isArray(value)) {
          next.push(...value);
        } else if (typeof value === 'object') {
          next.push(...Object.values(value as Record<string, unknown>));
        }
      } else if (typeof value === 'object') {
        const child = (value as Record<string, unknown>)[segment];
        if (child !== undefined) {
          next.push(child);
        }
      }
    }
    current = next;
  }
  return current;
}

/** Convenience: the first resolved value, or `undefined`. */
export function resolveValue(resource: unknown, path: string): unknown {
  return resolveValues(resource, path)[0];
}

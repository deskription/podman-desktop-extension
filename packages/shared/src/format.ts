/**
 * Formats resolved values for display according to a column/field `type`.
 *
 * This produces plain strings, suitable for table cells and detail fields. Rich
 * rendering (status badges, condition pills) can be layered on top in the UI;
 * keeping the canonical text form here makes the behaviour testable and shared.
 *
 * `memory` and `cpu` require the Kubernetes metrics API, which this extension
 * does not yet query, so they render as empty until that lands.
 */

import type { ResourceColumn, ResourceValueType } from './deskription';
import { resolveValues } from './jsonpath';

export const EMPTY_DISPLAY = '—';

/** Well-known column/field names resolvable without a `path`. */
const WELL_KNOWN_PATHS: Record<string, string> = {
  Name: 'metadata.name',
  Namespace: 'metadata.namespace',
  Labels: 'metadata.labels',
  Annotations: 'metadata.annotations',
  Created: 'metadata.creationTimestamp',
  'Created at': 'metadata.creationTimestamp',
  Owner: 'metadata.ownerReferences',
  Status: 'status.phase',
};

function effectivePath(name: string, path?: string): string | undefined {
  return path ?? WELL_KNOWN_PATHS[name];
}

function formatDatetime(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return EMPTY_DISPLAY;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function formatOwners(values: unknown[]): string {
  const refs = values.flatMap(v => (Array.isArray(v) ? v : [v]));
  const names = refs
    .map(ref =>
      ref && typeof ref === 'object'
        ? (ref as Record<string, unknown>).kind && (ref as Record<string, unknown>).name
          ? `${(ref as Record<string, unknown>).kind}/${(ref as Record<string, unknown>).name}`
          : undefined
        : undefined,
    )
    .filter((n): n is string => !!n);
  return names.length ? names.join(', ') : EMPTY_DISPLAY;
}

function formatScalar(value: unknown): string {
  if (value === undefined || value === null) {
    return EMPTY_DISPLAY;
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Formats the values resolved for a column/field with the given type. */
export function formatValues(values: unknown[], type?: ResourceValueType): string {
  switch (type) {
    case 'sum': {
      const total = values.reduce<number>(
        (acc, v) => acc + (typeof v === 'number' ? v : Number(v) || 0),
        0,
      );
      return String(total);
    }
    case 'datetime':
      return values.length ? formatDatetime(values[0]) : EMPTY_DISPLAY;
    case 'owners':
      return formatOwners(values);
    case 'memory':
    case 'cpu':
      return EMPTY_DISPLAY; // requires metrics API; not yet implemented
    case 'status':
    case 'conditions':
    case 'string':
    case undefined:
    default:
      return values.length ? values.map(formatScalar).join(', ') : EMPTY_DISPLAY;
  }
}

/**
 * Resolves and formats one cell/field against a resource. `root` is the object
 * a path is resolved against (the resource, or a row item inside a nested table).
 */
export function renderCell(root: unknown, column: ResourceColumn): string {
  const path = effectivePath(column.name, column.path);
  if (path === undefined) {
    return EMPTY_DISPLAY; // unresolved well-known name; render empty, never fail
  }
  return formatValues(resolveValues(root, path), column.type);
}

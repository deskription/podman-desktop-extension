/**
 * Merging of Deskription definitions, per `docs/concepts.md#merging`.
 *
 * Definitions are merged in load order (bundled defaults first, then cluster
 * definitions). Columns and fields are keyed by `name`: an entry whose name
 * already exists overrides the existing one in place (keeping its position);
 * a new name is appended. For `Resource`, the last loaded definition wins.
 */

import {
  type DeskriptionDefinition,
  type Gvk,
  type ResourceCategory,
  type ResourceColumn,
  type ResourceDetailsField,
  gvkKey,
  isResourceDefinition,
  isResourceDetailsDefinition,
  isResourceTableDefinition,
  selectorToGvk,
} from './deskription';

/** Merges name-keyed entries: existing names override in place, new ones append. */
export function mergeByName<T extends { name: string }>(base: T[], incoming: T[]): T[] {
  const result = base.slice();
  const indexByName = new Map(result.map((entry, index) => [entry.name, index]));
  for (const entry of incoming) {
    const existing = indexByName.get(entry.name);
    if (existing !== undefined) {
      result[existing] = entry;
    } else {
      indexByName.set(entry.name, result.length);
      result.push(entry);
    }
  }
  return result;
}

/** The fully merged rendering model for a single Kubernetes kind. */
export interface MergedKind {
  gvk: Gvk;
  /** Category from the last `Resource` definition; `undefined` if none classified it. */
  category?: ResourceCategory;
  columns: ResourceColumn[];
  fields: ResourceDetailsField[];
}

/**
 * Folds an ordered list of definitions into one {@link MergedKind} per GVK.
 * Pass bundled defaults first, then cluster definitions.
 */
export function mergeDefinitions(definitions: DeskriptionDefinition[]): Map<string, MergedKind> {
  const byKind = new Map<string, MergedKind>();

  const ensure = (gvk: Gvk): MergedKind => {
    const key = gvkKey(gvk);
    let merged = byKind.get(key);
    if (!merged) {
      merged = { gvk, columns: [], fields: [] };
      byKind.set(key, merged);
    }
    return merged;
  };

  for (const definition of definitions) {
    const gvk = selectorToGvk(definition.spec.selector);
    const merged = ensure(gvk);
    if (isResourceDefinition(definition)) {
      merged.category = definition.spec.type; // last wins
    } else if (isResourceTableDefinition(definition)) {
      merged.columns = mergeByName(merged.columns, definition.spec.columns);
    } else if (isResourceDetailsDefinition(definition)) {
      merged.fields = mergeByName(merged.fields, definition.spec.fields);
    }
  }

  return byKind;
}

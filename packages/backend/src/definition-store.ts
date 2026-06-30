import type { KubeConfig } from '@kubernetes/client-node';
import {
  type CategoryDescriptor,
  type DeskriptionDefinition,
  type Gvk,
  type KindDescriptor,
  type MergedKind,
  gvkKey,
  mergeDefinitions,
} from '@deskription/shared';

import bundledDefinitions from './generated/bundled-definitions.json';
import { discoverResource } from './kubernetes/discovery';
import { ResourceWatcher } from './kubernetes/resource-watcher';

/** The three Deskription CRD kinds we watch on the cluster, when installed. */
const DESKRIPTION_KINDS: Gvk[] = [
  { apiGroup: 'deskription.io', apiVersion: 'v1alpha1', kind: 'Resource' },
  { apiGroup: 'deskription.io', apiVersion: 'v1alpha1', kind: 'ResourceTable' },
  { apiGroup: 'deskription.io', apiVersion: 'v1alpha1', kind: 'ResourceDetails' },
];

const UNCATEGORIZED = 'Other';

/**
 * Holds the merged Deskription model: bundled defaults merged with any
 * `deskription.io` definitions found on the cluster. Cluster definitions are
 * watched live (when the CRDs are installed), so applying a definition updates
 * the UI without a reload. Bundled defaults are always present.
 */
export class DefinitionStore {
  readonly #bundled: DeskriptionDefinition[];
  #watchers: ResourceWatcher[] = [];
  #merged: Map<string, MergedKind>;

  constructor(private readonly onDidChange: () => void) {
    this.#bundled = bundledDefinitions as DeskriptionDefinition[];
    this.#merged = mergeDefinitions(this.#bundled);
  }

  /** (Re)starts cluster watching for the given context. Safe to call repeatedly. */
  async start(kc: KubeConfig | undefined): Promise<void> {
    this.stopWatchers();
    if (kc) {
      for (const gvk of DESKRIPTION_KINDS) {
        const info = await discoverResource(kc, gvk);
        if (!info) {
          continue; // Deskription CRDs not installed on this cluster
        }
        const watcher = new ResourceWatcher(
          kc,
          gvk,
          info,
          () => this.recompute(),
          () => this.recompute(),
        );
        watcher.start();
        this.#watchers.push(watcher);
      }
    }
    this.recompute();
  }

  getKindModel(gvk: Gvk): MergedKind | undefined {
    return this.#merged.get(gvkKey(gvk));
  }

  /** All known kinds grouped by category, sorted for a stable UI. */
  getCategories(): CategoryDescriptor[] {
    const byCategory = new Map<string, KindDescriptor[]>();
    for (const merged of this.#merged.values()) {
      const category = merged.category ?? UNCATEGORIZED;
      const kinds = byCategory.get(category) ?? [];
      kinds.push({ gvk: merged.gvk, key: gvkKey(merged.gvk), available: true });
      byCategory.set(category, kinds);
    }
    return [...byCategory.entries()]
      .map(([name, kinds]) => ({
        name,
        kinds: kinds.sort((a, b) => a.gvk.kind.localeCompare(b.gvk.kind)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private clusterDefinitions(): DeskriptionDefinition[] {
    return this.#watchers.flatMap(watcher => watcher.list() as unknown as DeskriptionDefinition[]);
  }

  private recompute(): void {
    this.#merged = mergeDefinitions([...this.#bundled, ...this.clusterDefinitions()]);
    this.onDidChange();
  }

  private stopWatchers(): void {
    for (const watcher of this.#watchers) {
      watcher.dispose();
    }
    this.#watchers = [];
  }

  dispose(): void {
    this.stopWatchers();
  }
}

import type { KubeConfig } from '@kubernetes/client-node';
import type { Webview } from '@podman-desktop/api';
import {
  type CategoryDescriptor,
  DeskriptionApi,
  type Gvk,
  type KindModel,
  type KubeObject,
  type ResourceListUpdate,
  gvkKey,
  subscriptionChannel,
} from '@deskription/shared';

import type { DefinitionStore } from './definition-store';
import { discoverResource } from './kubernetes/discovery';
import { ResourceWatcher } from './kubernetes/resource-watcher';

interface Subscription {
  gvk: Gvk;
  refCount: number;
  watcher?: ResourceWatcher;
  error?: string;
}

/**
 * Backend implementation of the {@link DeskriptionApi} contract. Owns the live
 * informers for kinds the user is currently viewing (ref-counted so the same
 * kind opened twice shares one watch) and pushes cache updates to the webview.
 */
export class DeskriptionApiImpl extends DeskriptionApi {
  readonly #subscriptions = new Map<string, Subscription>();

  constructor(
    private readonly store: DefinitionStore,
    private readonly getKubeConfig: () => KubeConfig | undefined,
    private readonly webview: Webview,
  ) {
    super();
  }

  async getCategories(): Promise<CategoryDescriptor[]> {
    return this.store.getCategories();
  }

  async getKindModel(gvk: Gvk): Promise<KindModel> {
    const merged = this.store.getKindModel(gvk);
    const kc = this.getKubeConfig();
    const info = kc ? await discoverResource(kc, gvk) : undefined;
    return {
      gvk,
      columns: merged?.columns ?? [],
      fields: merged?.fields ?? [],
      namespaced: info?.namespaced,
      available: !!info,
    };
  }

  async subscribeResources(gvk: Gvk): Promise<void> {
    const key = gvkKey(gvk);
    const existing = this.#subscriptions.get(key);
    if (existing) {
      existing.refCount++;
      this.push(existing);
      return;
    }

    const subscription: Subscription = { gvk, refCount: 1 };
    this.#subscriptions.set(key, subscription);

    const kc = this.getKubeConfig();
    if (!kc) {
      subscription.error = 'No Kubernetes context is configured.';
      this.push(subscription);
      return;
    }

    const info = await discoverResource(kc, gvk);
    if (!info) {
      subscription.error = `Kind "${gvk.kind}" is not available on the current cluster.`;
      this.push(subscription);
      return;
    }

    subscription.watcher = new ResourceWatcher(
      kc,
      gvk,
      info,
      () => {
        subscription.error = undefined;
        this.push(subscription);
      },
      reason => {
        subscription.error = reason;
        this.push(subscription);
      },
    );
    subscription.watcher.start();
    this.push(subscription);
  }

  async unsubscribeResources(gvk: Gvk): Promise<void> {
    const key = gvkKey(gvk);
    const subscription = this.#subscriptions.get(key);
    if (!subscription) {
      return;
    }
    subscription.refCount--;
    if (subscription.refCount <= 0) {
      subscription.watcher?.dispose();
      this.#subscriptions.delete(key);
    }
  }

  async getObject(
    gvk: Gvk,
    namespace: string | undefined,
    name: string,
  ): Promise<KubeObject | undefined> {
    return this.#subscriptions.get(gvkKey(gvk))?.watcher?.get(namespace, name);
  }

  private push(subscription: Subscription): void {
    const update: ResourceListUpdate = {
      key: gvkKey(subscription.gvk),
      items: subscription.watcher?.list() ?? [],
      error: subscription.error,
    };
    this.webview.postMessage({ id: subscriptionChannel(subscription.gvk), body: update }).catch(() => {
      /* webview may be gone */
    });
  }

  /** Drops all live watches; used when the active kubeconfig/context changes. */
  reset(): void {
    for (const subscription of this.#subscriptions.values()) {
      subscription.watcher?.dispose();
    }
    this.#subscriptions.clear();
  }

  dispose(): void {
    this.reset();
  }
}

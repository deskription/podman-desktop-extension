import {
  ADD,
  DELETE,
  ERROR,
  UPDATE,
  type Informer,
  type KubeConfig,
  type KubernetesListObject,
  type KubernetesObject,
  KubernetesObjectApi,
  type ObjectCache,
  makeInformer,
} from '@kubernetes/client-node';
import type { Disposable } from '@podman-desktop/api';
import type { Gvk, KubeObject } from '@deskription/shared';

import { apiVersionOf, collectionPath } from './kube-context';
import type { ResourceInfo } from './discovery';

/**
 * A live, generic informer for a single Kubernetes kind, identified only by its
 * {@link Gvk} — so it works uniformly for core resources, built-ins and CRDs.
 *
 * `makeInformer` keeps a local cache in sync via list+watch and reconnects on
 * its own; we surface cache changes through `onChange` and connection problems
 * through `onError`.
 */
export class ResourceWatcher implements Disposable {
  #informer?: Informer<KubernetesObject> & ObjectCache<KubernetesObject>;
  #stopped = false;

  constructor(
    private readonly kc: KubeConfig,
    private readonly gvk: Gvk,
    private readonly info: ResourceInfo,
    private readonly onChange: () => void,
    private readonly onError: (reason: string) => void,
  ) {}

  start(): void {
    const objApi = KubernetesObjectApi.makeApiClient(this.kc);
    const apiVersion = apiVersionOf(this.gvk);
    // List across all namespaces (cluster-wide collection); for namespaced kinds
    // this yields objects from every namespace, matching the watch path below.
    const listFn = (): Promise<KubernetesListObject<KubernetesObject>> =>
      objApi.list(apiVersion, this.gvk.kind);
    const path = collectionPath(this.gvk, this.info.plural);

    const informer = makeInformer<KubernetesObject>(this.kc, path, listFn);
    informer.on(ADD, () => this.onChange());
    informer.on(UPDATE, () => this.onChange());
    informer.on(DELETE, () => this.onChange());
    informer.on(ERROR, (err: unknown) => this.onError(String(err)));
    informer.start().catch((err: unknown) => this.onError(String(err)));
    this.#informer = informer;
  }

  list(): KubeObject[] {
    return (this.#informer?.list() ?? []) as KubeObject[];
  }

  get(namespace: string | undefined, name: string): KubeObject | undefined {
    return this.#informer?.get(name, namespace) as KubeObject | undefined;
  }

  dispose(): void {
    if (this.#stopped) {
      return;
    }
    this.#stopped = true;
    this.#informer?.stop().catch(() => {
      /* best effort on shutdown */
    });
  }
}

import { KubeConfig, KubernetesObjectApi, type V1APIResource } from '@kubernetes/client-node';
import type { Gvk } from '@deskription/shared';

import { apiVersionOf } from './kube-context';

/** What discovery tells us about a kind: its REST plural and namespacing. */
export interface ResourceInfo {
  plural: string;
  namespaced: boolean;
}

/**
 * `KubernetesObjectApi.resource()` does (and caches) exactly the discovery
 * lookup we need to resolve an arbitrary kind/CRD to its REST plural, but it is
 * `protected`. We reach it through this narrow typed view rather than reimplement
 * discovery. Isolated here so the single version-sensitive call is easy to audit.
 */
type WithResource = {
  resource(apiVersion: string, kind: string): Promise<V1APIResource | undefined>;
};

/**
 * Resolves a {@link Gvk} to its REST `plural` and whether it is namespaced, via
 * the API server's discovery information. Returns `undefined` if the cluster
 * does not serve this kind (e.g. a CRD that is not installed), so callers can
 * gracefully mark it unavailable instead of failing.
 */
export async function discoverResource(kc: KubeConfig, gvk: Gvk): Promise<ResourceInfo | undefined> {
  const objApi = KubernetesObjectApi.makeApiClient(kc) as unknown as WithResource;
  try {
    const apiResource = await objApi.resource(apiVersionOf(gvk), gvk.kind);
    if (!apiResource?.name) {
      return undefined;
    }
    return { plural: apiResource.name, namespaced: apiResource.namespaced ?? false };
  } catch {
    return undefined;
  }
}

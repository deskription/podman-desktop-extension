import { KubeConfig } from '@kubernetes/client-node';
import * as podmanDesktopApi from '@podman-desktop/api';
import type { Gvk } from '@deskription/shared';

/**
 * Loads the kubeconfig Podman Desktop is pointed at. Podman Desktop's own
 * `kubernetes` API only exposes the kubeconfig path and resource creation — it
 * cannot list or watch arbitrary resources — so we drive `@kubernetes/client-node`
 * directly from here, the same approach the built-in Kubernetes Dashboard uses.
 */
export function loadKubeConfig(): KubeConfig | undefined {
  const kc = new KubeConfig();
  try {
    const path = podmanDesktopApi.kubernetes.getKubeconfig().fsPath;
    kc.loadFromFile(path);
  } catch {
    try {
      kc.loadFromDefault();
    } catch {
      return undefined;
    }
  }
  return kc.getCurrentContext() ? kc : undefined;
}

/** `apps/v1` for grouped resources, or `v1` for the core group. */
export function apiVersionOf(gvk: Gvk): string {
  return gvk.apiGroup ? `${gvk.apiGroup}/${gvk.apiVersion}` : gvk.apiVersion;
}

/** The cluster-wide collection path used for listing and watching a kind. */
export function collectionPath(gvk: Gvk, plural: string): string {
  return gvk.apiGroup
    ? `/apis/${gvk.apiGroup}/${gvk.apiVersion}/${plural}`
    : `/api/${gvk.apiVersion}/${plural}`;
}

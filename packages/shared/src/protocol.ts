/**
 * The contract between the webview frontend and the extension backend.
 *
 * Request/response methods go through {@link DeskriptionApi} (RPC). Live resource
 * updates are pushed the other way as subscription messages on a per-kind
 * channel; see {@link subscriptionChannel}.
 */

import type { Gvk, ResourceColumn, ResourceDetailsField, ResourceCategory } from './deskription';
import { gvkKey } from './deskription';

/** A Kubernetes object as returned by the API server, kept intentionally open. */
export interface KubeObject {
  apiVersion?: string;
  kind?: string;
  metadata?: {
    name?: string;
    namespace?: string;
    uid?: string;
    creationTimestamp?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** A kind the user can browse, grouped under a category. */
export interface KindDescriptor {
  gvk: Gvk;
  /** `gvkKey(gvk)` — stable id used by the frontend and as part of channels. */
  key: string;
  /** Whether instances are namespaced (from discovery); undefined if the kind is not on the cluster. */
  namespaced?: boolean;
  /** True when the cluster actually serves this kind (discovery succeeded). */
  available: boolean;
}

export interface CategoryDescriptor {
  name: ResourceCategory;
  kinds: KindDescriptor[];
}

/** The merged rendering model for one kind, resolved on demand. */
export interface KindModel {
  gvk: Gvk;
  columns: ResourceColumn[];
  fields: ResourceDetailsField[];
  namespaced?: boolean;
  available: boolean;
}

/** Payload pushed on a kind's subscription channel whenever its cache changes. */
export interface ResourceListUpdate {
  key: string;
  items: KubeObject[];
  /** Set when the informer is offline (e.g. lost connection / forbidden). */
  error?: string;
}

/**
 * Backend API callable from the webview. The implementation lives in
 * `packages/backend/src/api-impl.ts`; the proxy is created in the frontend.
 * Every method must be async (RPC constraint).
 */
export abstract class DeskriptionApi {
  /** Categories and their kinds, built from the merged `Resource` definitions. */
  abstract getCategories(): Promise<CategoryDescriptor[]>;

  /** Merged table columns + detail fields for one kind. */
  abstract getKindModel(gvk: Gvk): Promise<KindModel>;

  /**
   * Start (or reuse) a live informer for a kind. Updates are pushed on
   * {@link subscriptionChannel}. The current cache is delivered immediately.
   */
  abstract subscribeResources(gvk: Gvk): Promise<void>;

  /** Release a previous {@link subscribeResources}; the informer stops when idle. */
  abstract unsubscribeResources(gvk: Gvk): Promise<void>;

  /** A single object from the live cache, or undefined if not present. */
  abstract getObject(gvk: Gvk, namespace: string | undefined, name: string): Promise<KubeObject | undefined>;
}

/** Channel id the backend pushes {@link ResourceListUpdate} on for a kind. */
export function subscriptionChannel(gvk: Gvk): string {
  return `resources:${gvkKey(gvk)}`;
}

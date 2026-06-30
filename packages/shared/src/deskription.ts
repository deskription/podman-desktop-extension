/**
 * Deskription definition model (API group `deskription.io`, version `v1alpha1`).
 *
 * These are plain Kubernetes resources, so the types here mirror a CR shape
 * (`apiVersion` / `kind` / `metadata` / `spec`) rather than depending on any
 * UI framework. They are deliberately kept in sync with the upstream
 * `deskription` repository (`docs/` + `schema/`).
 */

export const DESKRIPTION_API_VERSION = 'deskription.io/v1alpha1';

/**
 * Names a Kubernetes resource kind. All three fields are matched exactly in
 * v1alpha1. For the core group the literal `core` and the empty string are
 * equivalent.
 */
export interface ResourceSelector {
  apiGroup: string;
  apiVersion: string;
  kind: string;
}

/** Open enum: any string is allowed so new categories need no spec change. */
export type ResourceCategory =
  | 'Workload'
  | 'Storage'
  | 'Data'
  | 'RBAC'
  | 'CICD'
  | 'Compute'
  | 'Network'
  | 'Operators'
  | (string & {});

/** How a column/field value is rendered. Defaults to `string`. */
export type ResourceValueType =
  | 'string'
  | 'status'
  | 'conditions'
  | 'sum'
  | 'owners'
  | 'memory'
  | 'cpu'
  | 'datetime';

/** Rendering hint for column width. Defaults to `default`. */
export type ResourceColumnWidth = 'short' | 'default' | 'wide';

export interface ResourceColumn {
  /** Header shown to the user; also the merge key across definitions. */
  name: string;
  /** JSONPath into the resource; leading `$.` optional. May be omitted for well-known names. */
  path?: string;
  type?: ResourceValueType;
  width?: ResourceColumnWidth;
}

export type ResourceDetailsField =
  | {
      name: string;
      path?: string;
      type?: Exclude<ResourceValueType, never>;
    }
  | {
      name: string;
      path?: string;
      type: 'table';
      /** Nested table (e.g. a Pod's containers); column paths are row-relative. */
      table: { columns: ResourceColumn[] };
    };

interface ObjectMeta {
  name: string;
  [key: string]: unknown;
}

interface DeskriptionBase {
  apiVersion: typeof DESKRIPTION_API_VERSION;
  metadata: ObjectMeta;
}

export interface ResourceDefinition extends DeskriptionBase {
  kind: 'Resource';
  spec: { selector: ResourceSelector; type: ResourceCategory };
}

export interface ResourceTableDefinition extends DeskriptionBase {
  kind: 'ResourceTable';
  spec: { selector: ResourceSelector; columns: ResourceColumn[] };
}

export interface ResourceDetailsDefinition extends DeskriptionBase {
  kind: 'ResourceDetails';
  spec: { selector: ResourceSelector; fields: ResourceDetailsField[] };
}

export type DeskriptionDefinition =
  | ResourceDefinition
  | ResourceTableDefinition
  | ResourceDetailsDefinition;

export function isResourceDefinition(d: DeskriptionDefinition): d is ResourceDefinition {
  return d.kind === 'Resource';
}
export function isResourceTableDefinition(d: DeskriptionDefinition): d is ResourceTableDefinition {
  return d.kind === 'ResourceTable';
}
export function isResourceDetailsDefinition(
  d: DeskriptionDefinition,
): d is ResourceDetailsDefinition {
  return d.kind === 'ResourceDetails';
}

/**
 * Identifies a target Kubernetes kind. `apiGroup` is normalised: the core group
 * is represented by the empty string `''` here (the literal `core` is mapped to
 * it), matching how the Kubernetes API server addresses resources.
 */
export interface Gvk {
  apiGroup: string;
  apiVersion: string;
  kind: string;
}

/** Normalises a selector to a {@link Gvk}, collapsing `core` to `''`. */
export function selectorToGvk(selector: ResourceSelector): Gvk {
  return {
    apiGroup: selector.apiGroup === 'core' ? '' : selector.apiGroup,
    apiVersion: selector.apiVersion,
    kind: selector.kind,
  };
}

/** Stable string key for a {@link Gvk}, usable as a map key or RPC channel. */
export function gvkKey(gvk: Gvk): string {
  return `${gvk.apiGroup || 'core'}/${gvk.apiVersion}/${gvk.kind}`;
}

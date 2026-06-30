import { describe, expect, test } from 'vitest';

import type { DeskriptionDefinition } from './deskription';
import { gvkKey, selectorToGvk } from './deskription';
import { resolveValues } from './jsonpath';
import { formatValues, renderCell } from './format';
import { mergeByName, mergeDefinitions } from './merge';

describe('selectorToGvk / gvkKey', () => {
  test('collapses core group to empty string and keys it back as core', () => {
    const gvk = selectorToGvk({ apiGroup: 'core', apiVersion: 'v1', kind: 'Pod' });
    expect(gvk.apiGroup).toBe('');
    expect(gvkKey(gvk)).toBe('core/v1/Pod');
  });

  test('keeps real groups', () => {
    expect(gvkKey(selectorToGvk({ apiGroup: 'apps', apiVersion: 'v1', kind: 'Deployment' }))).toBe(
      'apps/v1/Deployment',
    );
  });
});

describe('resolveValues', () => {
  const pod = {
    metadata: { name: 'p1' },
    status: { containerStatuses: [{ restartCount: 2 }, { restartCount: 3 }] },
  };

  test('property access', () => {
    expect(resolveValues(pod, 'metadata.name')).toEqual(['p1']);
    expect(resolveValues(pod, '$.metadata.name')).toEqual(['p1']);
  });

  test('wildcard fans out over arrays', () => {
    expect(resolveValues(pod, 'status.containerStatuses.*.restartCount')).toEqual([2, 3]);
  });

  test('missing path yields empty', () => {
    expect(resolveValues(pod, 'spec.nope')).toEqual([]);
  });
});

describe('formatValues', () => {
  test('sum adds resolved numbers', () => {
    expect(formatValues([2, 3], 'sum')).toBe('5');
  });
  test('owners renders kind/name', () => {
    expect(formatValues([[{ kind: 'ReplicaSet', name: 'rs1' }]], 'owners')).toBe('ReplicaSet/rs1');
  });
  test('empty renders dash', () => {
    expect(formatValues([], 'string')).toBe('—');
  });
});

describe('renderCell well-known names', () => {
  test('resolves Name without an explicit path', () => {
    expect(renderCell({ metadata: { name: 'svc' } }, { name: 'Name' })).toBe('svc');
  });
});

describe('mergeByName', () => {
  test('overrides in place and appends new', () => {
    const merged = mergeByName(
      [{ name: 'A', v: 1 }, { name: 'B', v: 2 }],
      [{ name: 'B', v: 9 }, { name: 'C', v: 3 }],
    );
    expect(merged).toEqual([{ name: 'A', v: 1 }, { name: 'B', v: 9 }, { name: 'C', v: 3 }]);
  });
});

describe('mergeDefinitions', () => {
  test('folds Resource/Table/Details per kind, last category wins', () => {
    const selector = { apiGroup: 'apps', apiVersion: 'v1', kind: 'Deployment' };
    const defs: DeskriptionDefinition[] = [
      { apiVersion: 'deskription.io/v1alpha1', kind: 'Resource', metadata: { name: 'd' }, spec: { selector, type: 'Workload' } },
      { apiVersion: 'deskription.io/v1alpha1', kind: 'ResourceTable', metadata: { name: 'd' }, spec: { selector, columns: [{ name: 'Name' }] } },
      { apiVersion: 'deskription.io/v1alpha1', kind: 'ResourceTable', metadata: { name: 'd2' }, spec: { selector, columns: [{ name: 'Name', path: 'metadata.name' }, { name: 'Extra' }] } },
      { apiVersion: 'deskription.io/v1alpha1', kind: 'Resource', metadata: { name: 'd3' }, spec: { selector, type: 'Compute' } },
    ];
    const merged = mergeDefinitions(defs).get('apps/v1/Deployment');
    expect(merged?.category).toBe('Compute');
    expect(merged?.columns).toEqual([{ name: 'Name', path: 'metadata.name' }, { name: 'Extra' }]);
  });
});

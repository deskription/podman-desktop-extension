<script lang="ts">
  import type { Gvk, KindModel, KubeObject, ResourceColumn, ResourceDetailsField } from '@deskription/shared';
  import { renderCell, resolveValues } from '@deskription/shared';

  let {
    gvk,
    model,
    object,
    onBack,
  }: {
    gvk: Gvk;
    model: KindModel;
    object: KubeObject;
    onBack: () => void;
  } = $props();

  const fallbackFields: ResourceDetailsField[] = [
    { name: 'Name' },
    { name: 'Namespace' },
    { name: 'Created at' },
  ];
  const fields = $derived(model.fields.length > 0 ? model.fields : fallbackFields);

  function isTableField(
    field: ResourceDetailsField,
  ): field is Extract<ResourceDetailsField, { type: 'table' }> {
    return 'type' in field && field.type === 'table';
  }

  /** Rows for a nested table field: items resolved from the field's path. */
  function nestedRows(field: Extract<ResourceDetailsField, { type: 'table' }>): unknown[] {
    return field.path ? resolveValues(object, field.path) : [];
  }
</script>

<div class="flex h-full flex-col overflow-hidden">
  <header class="flex items-center gap-3 border-b border-[var(--pd-content-divider)] px-4 py-2">
    <button
      type="button"
      class="rounded border border-[var(--pd-content-divider)] px-2 py-0.5 text-sm hover:bg-[var(--pd-content-card-hover-bg)]"
      onclick={onBack}
    >
      ← Back
    </button>
    <div>
      <h1 class="text-lg font-semibold">{object.metadata?.name}</h1>
      <p class="text-xs text-[var(--pd-content-sub-header)]">{gvk.kind} · {gvk.apiGroup || 'core'}/{gvk.apiVersion}</p>
    </div>
  </header>

  <div class="overflow-auto p-4">
    <dl class="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
      {#each fields as field (field.name)}
        <dt class="font-medium text-[var(--pd-content-sub-header)]">{field.name}</dt>
        <dd>
          {#if isTableField(field)}
            <table class="border-collapse text-sm">
              <thead>
                <tr class="text-left text-[var(--pd-content-sub-header)]">
                  {#each field.table.columns as column (column.name)}
                    <th class="pr-4 font-medium">{column.name}</th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each nestedRows(field) as item, index (index)}
                  <tr>
                    {#each field.table.columns as column (column.name)}
                      <td class="pr-4">{renderCell(item, column)}</td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else}
            {renderCell(object, field as ResourceColumn)}
          {/if}
        </dd>
      {/each}
    </dl>
  </div>
</div>

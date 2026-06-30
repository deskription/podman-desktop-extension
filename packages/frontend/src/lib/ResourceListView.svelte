<script lang="ts">
  import type { Gvk, KindModel, KubeObject, ResourceColumn } from '@deskription/shared';
  import { renderCell } from '@deskription/shared';
  import { watchResources } from '/@/api/client';

  let {
    gvk,
    model,
    onSelectObject,
  }: {
    gvk: Gvk;
    model: KindModel;
    onSelectObject: (object: KubeObject) => void;
  } = $props();

  let rows = $state<KubeObject[]>([]);
  let error = $state<string | undefined>(undefined);
  let loading = $state(true);

  // Re-subscribe whenever the selected kind changes; cleanup stops the watch.
  $effect(() => {
    const currentGvk = gvk;
    rows = [];
    error = undefined;
    loading = true;
    const stop = watchResources(currentGvk, update => {
      rows = update.items;
      error = update.error;
      loading = false;
    });
    return stop;
  });

  const fallbackColumns: ResourceColumn[] = [{ name: 'Name' }, { name: 'Namespace' }];
  const columns = $derived(model.columns.length > 0 ? model.columns : fallbackColumns);

  function rowKey(object: KubeObject): string {
    return (
      object.metadata?.uid ?? `${object.metadata?.namespace ?? ''}/${object.metadata?.name ?? ''}`
    );
  }
</script>

<div class="flex h-full flex-col overflow-hidden">
  <header class="border-b border-[var(--pd-content-divider)] px-4 py-2">
    <h1 class="text-lg font-semibold">{gvk.kind}</h1>
    <p class="text-xs text-[var(--pd-content-sub-header)]">{gvk.apiGroup || 'core'}/{gvk.apiVersion}</p>
  </header>

  {#if error}
    <p class="m-4 rounded border border-[var(--pd-state-warning)] p-3 text-sm text-[var(--pd-state-warning)]">
      {error}
    </p>
  {:else if loading}
    <p class="m-4 text-sm text-[var(--pd-content-sub-header)]">Loading…</p>
  {:else if rows.length === 0}
    <p class="m-4 text-sm text-[var(--pd-content-sub-header)]">No resources of this kind.</p>
  {:else}
    <div class="overflow-auto">
      <table class="w-full border-collapse text-sm">
        <thead>
          <tr class="border-b border-[var(--pd-content-divider)] text-left text-[var(--pd-content-sub-header)]">
            {#each columns as column (column.name)}
              <th class="px-4 py-2 font-medium">{column.name}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as object (rowKey(object))}
            <tr
              class="cursor-pointer border-b border-[var(--pd-content-divider)] hover:bg-[var(--pd-content-card-hover-bg)]"
              onclick={() => onSelectObject(object)}
            >
              {#each columns as column (column.name)}
                <td class="px-4 py-1.5">{renderCell(object, column)}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

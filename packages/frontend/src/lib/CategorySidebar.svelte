<script lang="ts">
  import type { CategoryDescriptor, Gvk, KindDescriptor } from '@deskription/shared';

  let {
    categories,
    selectedKey,
    onSelect,
  }: {
    categories: CategoryDescriptor[];
    selectedKey: string | undefined;
    onSelect: (gvk: Gvk) => void;
  } = $props();
</script>

<nav class="w-64 shrink-0 overflow-y-auto border-r border-[var(--pd-content-divider)] py-2">
  {#each categories as category (category.name)}
    <div class="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-[var(--pd-content-sub-header)]">
      {category.name}
    </div>
    {#each category.kinds as kind (kind.key)}
      <button
        type="button"
        class="block w-full truncate px-4 py-1 text-left text-sm hover:bg-[var(--pd-content-card-hover-bg)]"
        class:bg-[var(--pd-content-card-selected-bg)]={kind.key === selectedKey}
        class:text-[var(--pd-content-card-text)]={kind.key === selectedKey}
        onclick={() => onSelect(kind.gvk)}
      >
        {kind.gvk.kind}
        <span class="text-[var(--pd-content-sub-header)]">
          {kind.gvk.apiGroup || 'core'}/{kind.gvk.apiVersion}
        </span>
      </button>
    {/each}
  {/each}
  {#if categories.length === 0}
    <p class="px-4 py-3 text-sm text-[var(--pd-content-sub-header)]">No definitions loaded.</p>
  {/if}
</nav>

<script lang="ts">
  import type { CategoryDescriptor, Gvk, KindModel, KubeObject } from '@deskription/shared';
  import { onMount } from 'svelte';
  import { client } from '/@/api/client';
  import CategorySidebar from '/@/lib/CategorySidebar.svelte';
  import ResourceListView from '/@/lib/ResourceListView.svelte';
  import ResourceDetailView from '/@/lib/ResourceDetailView.svelte';

  let categories = $state<CategoryDescriptor[]>([]);
  let selectedGvk = $state<Gvk | undefined>(undefined);
  let selectedModel = $state<KindModel | undefined>(undefined);
  let selectedObject = $state<KubeObject | undefined>(undefined);
  let selectedKey = $state<string | undefined>(undefined);

  onMount(async () => {
    categories = await client.getCategories();
  });

  async function selectKind(gvk: Gvk): Promise<void> {
    selectedObject = undefined;
    selectedGvk = gvk;
    selectedModel = await client.getKindModel(gvk);
    selectedKey = selectedModel.gvk
      ? `${gvk.apiGroup || 'core'}/${gvk.apiVersion}/${gvk.kind}`
      : undefined;
  }
</script>

<main class="flex h-full w-full overflow-hidden">
  <CategorySidebar {categories} {selectedKey} onSelect={selectKind} />

  <section class="flex-1 overflow-hidden">
    {#if selectedGvk && selectedModel}
      {#if selectedObject}
        <ResourceDetailView
          gvk={selectedGvk}
          model={selectedModel}
          object={selectedObject}
          onBack={() => (selectedObject = undefined)}
        />
      {:else}
        <ResourceListView
          gvk={selectedGvk}
          model={selectedModel}
          onSelectObject={object => (selectedObject = object)}
        />
      {/if}
    {:else}
      <div class="flex h-full items-center justify-center text-sm text-[var(--pd-content-sub-header)]">
        Select a resource kind to begin.
      </div>
    {/if}
  </section>
</main>

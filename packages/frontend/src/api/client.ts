import {
  DeskriptionApi,
  type Gvk,
  type ResourceListUpdate,
  RpcBrowser,
  subscriptionChannel,
} from '@deskription/shared';

/**
 * Frontend side of the backend contract. Request/response calls go through the
 * RPC proxy; live resource lists arrive as subscription messages we bridge to a
 * callback in {@link watchResources}.
 */
const podmanDesktopApi = acquirePodmanDesktopApi();
export const rpcBrowser: RpcBrowser = new RpcBrowser(window, podmanDesktopApi);
export const client: DeskriptionApi = rpcBrowser.getProxy<DeskriptionApi>();

/** Subscribes to live updates for a kind; returns an unsubscribe function. */
export function watchResources(gvk: Gvk, onUpdate: (update: ResourceListUpdate) => void): () => void {
  const subscriber = rpcBrowser.subscribe(subscriptionChannel(gvk), (body: ResourceListUpdate) => {
    onUpdate(body);
  });
  void client.subscribeResources(gvk);
  return () => {
    subscriber.unsubscribe();
    void client.unsubscribeResources(gvk);
  };
}

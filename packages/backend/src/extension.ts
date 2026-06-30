import * as fs from 'node:fs';
import * as extensionApi from '@podman-desktop/api';
import type { ExtensionContext, WebviewPanel } from '@podman-desktop/api';
import { DeskriptionApi, RpcExtension } from '@deskription/shared';

import { DeskriptionApiImpl } from './api-impl';
import { DefinitionStore } from './definition-store';
import { loadKubeConfig } from './kubernetes/kube-context';

export async function activate(extensionContext: ExtensionContext): Promise<void> {
  console.log('starting deskription extension');

  const panel = extensionApi.window.createWebviewPanel('deskription', 'Deskription', {
    localResourceRoots: [extensionApi.Uri.joinPath(extensionContext.extensionUri, 'media')],
  });
  extensionContext.subscriptions.push(panel);
  panel.webview.html = await loadIndexHtml(extensionContext, panel);

  let kubeConfig = loadKubeConfig();

  // The merged model is pulled on demand by the frontend, so a change just needs
  // to be available next time getCategories/getKindModel is called.
  const store = new DefinitionStore(() => {});
  extensionContext.subscriptions.push(store);

  const api = new DeskriptionApiImpl(store, () => kubeConfig, panel.webview);
  extensionContext.subscriptions.push(api);

  const rpc = new RpcExtension(panel.webview);
  // The concrete class carries the method implementations RpcExtension reflects
  // over; the contract type is the abstract DeskriptionApi.
  rpc.registerInstance<DeskriptionApi>(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    DeskriptionApiImpl as unknown as { new (...args: any[]): DeskriptionApi },
    api,
  );

  await store.start(kubeConfig);

  extensionContext.subscriptions.push(
    extensionApi.kubernetes.onDidUpdateKubeconfig(async () => {
      kubeConfig = loadKubeConfig();
      api.reset();
      await store.start(kubeConfig);
    }),
  );
}

export async function deactivate(): Promise<void> {
  console.log('stopping deskription extension');
}

/**
 * Loads the built frontend `index.html` and rewrites its asset references to
 * webview URIs (the same approach as the official full extension template).
 */
async function loadIndexHtml(
  extensionContext: ExtensionContext,
  panel: WebviewPanel,
): Promise<string> {
  const indexHtmlUri = extensionApi.Uri.joinPath(extensionContext.extensionUri, 'media', 'index.html');
  let indexHtml = await fs.promises.readFile(indexHtmlUri.fsPath, 'utf8');

  const rewrite = (attribute: 'src' | 'href', tagPattern: RegExp): void => {
    for (const tag of indexHtml.match(tagPattern) ?? []) {
      const reference = tag.match(new RegExp(`${attribute}="(.*?)"`))?.[1];
      if (reference) {
        const webviewUri = panel.webview.asWebviewUri(
          extensionApi.Uri.joinPath(extensionContext.extensionUri, 'media', reference),
        );
        indexHtml = indexHtml.replace(reference, webviewUri.toString());
      }
    }
  };
  rewrite('src', /<script.*?src="(.*?)".*?>/g);
  rewrite('href', /<link.*?href="(.*?)".*?>/g);
  return indexHtml;
}

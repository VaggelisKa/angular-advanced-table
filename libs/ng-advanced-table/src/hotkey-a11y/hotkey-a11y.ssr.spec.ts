// Rendering on the server makes Angular replace DOM globals of this worker for good. Vitest only
// shares a worker between specs with equal environment options, so setting one here gives this spec
// a worker of its own.
// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.test/hotkey-a11y" }

import type { ApplicationConfig } from '@angular/core';
import { Component, destroyPlatform, mergeApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication, provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';

import { NatTableHotkeyA11y } from './hotkey-a11y.directive';

@Component({
  selector: 'test-hotkey-hydration-host',
  imports: [NatTableHotkeyA11y],
  template: `
    <button data-testid="text" natHotkeyA11y="rowActivate" type="button">Save</button>
    <button aria-label="Save order" data-testid="label" natHotkeyA11y="rowActivate" type="button">Save</button>
    <button [attr.aria-label]="label" data-testid="bound" natHotkeyA11y="rowActivate" type="button">Save</button>
  `
})
class HotkeyHydrationHost {
  protected readonly label = 'Save all';
}

const TAG = 'test-hotkey-hydration-host';
const clientConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection(), provideClientHydration(withNoIncrementalHydration())]
};

const renderOnServer = async (): Promise<string> => {
  destroyPlatform();
  vi.stubGlobal('MutationObserver', undefined);

  try {
    return await renderApplication(
      async (context) =>
        bootstrapApplication(
          HotkeyHydrationHost,
          mergeApplicationConfig(clientConfig, { providers: [provideServerRendering()] }),
          context
        ),
      {
        document: `<html><head></head><body><${TAG}></${TAG}></body></html>`,
        url: 'https://example.test/',
        allowedHosts: ['example.test']
      }
    );
  } finally {
    vi.unstubAllGlobals();
    destroyPlatform();
  }
};

const readButtons = (root: ParentNode): (string | null)[][] =>
  ['text', 'label', 'bound'].map((id) => {
    const button = root.querySelector(`[data-testid="${id}"]`);

    return ['aria-label', 'aria-keyshortcuts'].map((name) => button?.getAttribute(name) ?? null);
  });

describe('FEATURE: server-rendered shortcut labels', () => {
  describe('GIVEN: buttons with a shortcut in a server-rendered page', () => {
    it('THEN: the shortcut is in each label once after hydration', async () => {
      const server = new DOMParser().parseFromString(await renderOnServer(), 'text/html');

      expect(readButtons(server)).toStrictEqual([
        [null, 'Enter Space'],
        ['Save order', 'Enter Space'],
        ['Save all', 'Enter Space']
      ]);

      document.body.innerHTML = server.body.innerHTML;

      const served = document.querySelector('[data-testid="label"]');
      const appRef = await bootstrapApplication(HotkeyHydrationHost, clientConfig);

      await appRef.whenStable();

      expect(document.querySelector('[data-testid="label"]')).toBe(served);
      expect(readButtons(document)).toStrictEqual([
        ['Save (Shortcut: Enter Space)', 'Enter Space'],
        ['Save order (Shortcut: Enter Space)', 'Enter Space'],
        ['Save all (Shortcut: Enter Space)', 'Enter Space']
      ]);

      appRef.destroy();
    });
  });
});

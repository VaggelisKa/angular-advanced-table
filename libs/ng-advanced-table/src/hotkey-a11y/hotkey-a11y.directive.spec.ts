import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NAT_DA_LOCALE_LABELS, provideNatTableLocales } from 'ng-advanced-table/locale';

import { NatTableService } from '../domain-logic/table.service';
import { DEFAULT_NAT_TABLE_KEYBINDINGS } from './common/keybindings.const';
import type { NatTableKeybindings } from './common/keybindings.type';
import { NatTableHotkeyA11y } from './hotkey-a11y.directive';
import { provideNatTableKeybindings } from './keybindings.provider';
import { serializeShortcutValue } from './utils/keybindings.util';

const queryRequired = <T extends HTMLElement = HTMLElement>(f: ComponentFixture<unknown>, sel: string): T => {
  const element = (f.nativeElement as HTMLElement).querySelector<T>(sel);

  if (!element) {
    throw new Error(`Expected to find element matching "${sel}".`);
  }

  return element;
};

@Component({
  selector: 'test-fallback-host',
  imports: [NatTableHotkeyA11y],
  template: `
    <button [natHotkeyA11y]="actionKey()" data-testid="fallback-btn" type="button">Activate Row</button>
    <button [natTableHotkeyA11y]="actionKey()" data-testid="alias-btn" type="button">Alias Button</button>
  `
})
class FallbackHost {
  public readonly actionKey = signal<keyof NatTableKeybindings>('rowActivate');
}

@Component({
  selector: 'test-service-host',
  imports: [NatTableHotkeyA11y],
  providers: [NatTableService],
  template: `
    <button [natHotkeyA11y]="actionKey()" data-testid="service-btn" type="button">
      {{ text() }}
    </button>
    <button [attr.aria-label]="label()" [natHotkeyA11y]="actionKey()" data-testid="labelled-btn" type="button">
      {{ text() }}
    </button>
  `
})
class ServiceHost {
  public readonly actionKey = signal<keyof NatTableKeybindings>('rowActivate');
  public readonly text = signal('Perform Action');
  public readonly label = signal<string | null>('Open order');
}

describe('FEATURE: NatTableHotkeyA11y', () => {
  describe('GIVEN: Fallback scenarios (without NatTableService)', () => {
    let fixture: ComponentFixture<FallbackHost>;
    let host: FallbackHost;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [FallbackHost],
        providers: [
          provideZonelessChangeDetection(),
          provideNatTableKeybindings({
            rowActivate: 'Space',
            columnReorderLeft: { key: 'ArrowLeft', shiftKey: true }
          })
        ]
      }).compileComponents();

      fixture = TestBed.createComponent(FallbackHost);
      host = fixture.componentInstance;
      await fixture.whenStable();
    });

    describe('WHEN: fall back to global NAT_TABLE_KEYBINDINGS configuration', () => {
      it('THEN: it writes the configured fallback shortcut attributes', () => {
        fixture.detectChanges();
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="fallback-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Space');
        expect(button.getAttribute('aria-label')).toBe('Activate Row (Shortcut: Space)');
      });
    });

    describe('WHEN: support other input aliases like natTableHotkeyA11y', () => {
      it('THEN: it maps input aliases to the same shortcut attributes', () => {
        fixture.detectChanges();
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="alias-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Space');
        expect(button.getAttribute('aria-label')).toBe('Alias Button (Shortcut: Space)');
      });
    });

    describe('WHEN: update attributes when actionKey changes', () => {
      it('THEN: it refreshes aria attributes for the new action', async () => {
        host.actionKey.set('columnReorderLeft');
        fixture.detectChanges();
        await fixture.whenStable();

        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="fallback-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Shift+ArrowLeft');
        expect(button.getAttribute('aria-label')).toBe('Activate Row (Shortcut: Shift+ArrowLeft)');
      });
    });

    describe('WHEN: use default keybindings if not overridden in NAT_TABLE_KEYBINDINGS', () => {
      it('THEN: it uses the default shortcut for missing overrides', async () => {
        host.actionKey.set('columnReorderRight');
        fixture.detectChanges();
        await fixture.whenStable();

        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="fallback-btn"]');

        // prettier-ignore
        expect(button.getAttribute('aria-keyshortcuts')).toBe(serializeShortcutValue(DEFAULT_NAT_TABLE_KEYBINDINGS.columnReorderRight));
      });
    });

    describe('WHEN: initialize attributes when MutationObserver is unavailable', () => {
      it('THEN: it sets the fallback aria attributes without observer support', async () => {
        const originalMutationObserver = globalThis.MutationObserver;

        vi.stubGlobal('MutationObserver', undefined);

        const noObserverFixture = TestBed.createComponent(FallbackHost);

        try {
          await noObserverFixture.whenStable();
          noObserverFixture.detectChanges();

          const button = queryRequired<HTMLButtonElement>(noObserverFixture, '[data-testid="fallback-btn"]');

          expect(button.getAttribute('aria-keyshortcuts')).toBe('Space');
          expect(button.getAttribute('aria-label')).toBe('Activate Row (Shortcut: Space)');
        } finally {
          noObserverFixture.destroy();
          vi.stubGlobal('MutationObserver', originalMutationObserver);
        }
      });
    });
  });

  describe('GIVEN: Scoped scenarios (with NatTableService)', () => {
    let fixture: ComponentFixture<ServiceHost>;
    let host: ServiceHost;
    let service: NatTableService;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [ServiceHost],
        providers: [provideZonelessChangeDetection(), provideNatTableLocales({ da: NAT_DA_LOCALE_LABELS })]
      }).compileComponents();

      fixture = TestBed.createComponent(ServiceHost);
      host = fixture.componentInstance;
      service = fixture.debugElement.injector.get(NatTableService);
      await fixture.whenStable();
    });

    describe('WHEN: resolve keybindings from NatTableService and default values', () => {
      it('THEN: it uses service-scoped shortcuts and defaults', () => {
        fixture.detectChanges();
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Enter Space');
        expect(button.getAttribute('aria-label')).toBe('Perform Action (Shortcut: Enter Space)');
      });
    });

    describe('WHEN: update keybindings dynamically when service keybindings change', () => {
      it('THEN: it refreshes the scoped shortcut attributes', async () => {
        service.configure({ keybindings: { rowActivate: 'Ctrl+Enter' } });
        fixture.detectChanges();
        await fixture.whenStable();

        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+Enter');
        expect(button.getAttribute('aria-label')).toBe('Perform Action (Shortcut: Control+Enter)');
      });
    });

    describe('WHEN: update aria-label reactively when inner text changes (MutationObserver)', () => {
      it('THEN: it refreshes the accessible label after text mutations', async () => {
        fixture.detectChanges();
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        const mutationPromise = new Promise<void>((resolve) => {
          const obs = new MutationObserver(() => {
            const label = button.getAttribute('aria-label');

            if (label?.includes('Execute Row')) {
              obs.disconnect();
              resolve();
            }
          });

          obs.observe(button, { childList: true, attributes: true, attributeFilter: ['aria-label'] });
        });

        host.text.set('Execute Row');
        fixture.detectChanges();

        await mutationPromise;
        fixture.detectChanges();

        expect(button.getAttribute('aria-label')).toBe('Execute Row (Shortcut: Enter Space)');
      });
    });

    describe('WHEN: the app sets its own aria-label and the shortcut changes after that', () => {
      it('THEN: it adds only the new shortcut to the label of the app', async () => {
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        button.setAttribute('aria-label', 'Open order');
        await vi.waitFor(() => expect(button.getAttribute('aria-label')).toBe('Open order (Shortcut: Enter Space)'));
        // Lets the directive see its own write.
        await new Promise<void>((resolve) => setTimeout(resolve));

        service.configure({ keybindings: { rowActivate: 'Ctrl+Enter' } });
        await fixture.whenStable();

        expect(button.getAttribute('aria-label')).toBe('Open order (Shortcut: Control+Enter)');
      });
    });

    describe('WHEN: the app sets the aria-label to the name the button already has', () => {
      it('THEN: it adds the shortcut again', async () => {
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');
        const labelled = queryRequired<HTMLButtonElement>(fixture, '[data-testid="labelled-btn"]');

        button.setAttribute('aria-label', 'Perform Action');
        labelled.setAttribute('aria-label', 'Open order');
        await new Promise<void>((resolve) => setTimeout(resolve));
        await fixture.whenStable();

        expect(button.getAttribute('aria-label')).toBe('Perform Action (Shortcut: Enter Space)');
        expect(labelled.getAttribute('aria-label')).toBe('Open order (Shortcut: Enter Space)');
      });
    });

    describe('WHEN: the app removes the aria-label', () => {
      it('THEN: it goes back to the text with the shortcut', async () => {
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        button.removeAttribute('aria-label');
        host.label.set(null);
        await new Promise<void>((resolve) => setTimeout(resolve));
        await fixture.whenStable();

        expect(button.getAttribute('aria-label')).toBe('Perform Action (Shortcut: Enter Space)');
        expect(queryRequired(fixture, '[data-testid="labelled-btn"]').getAttribute('aria-label')).toBe(
          'Perform Action (Shortcut: Enter Space)'
        );
      });
    });

    describe('WHEN: the app binds the aria-label', () => {
      it('THEN: it keeps that label at first and when the shortcut changes in the same render', async () => {
        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="labelled-btn"]');

        expect(button.getAttribute('aria-label')).toBe('Open order (Shortcut: Enter Space)');

        host.label.set('Close order');
        service.configure({ keybindings: { rowActivate: 'Ctrl+Enter' } });
        await fixture.whenStable();

        expect(button.getAttribute('aria-label')).toBe('Close order (Shortcut: Control+Enter)');
      });
    });

    describe('WHEN: the table locale has a registered dictionary', () => {
      it('THEN: it phrases the shortcut suffix in that locale', async () => {
        service.configure({ locale: 'da' });
        fixture.detectChanges();
        await fixture.whenStable();

        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        expect(button.getAttribute('aria-keyshortcuts')).toBe('Enter Space');
        expect(button.getAttribute('aria-label')).toBe('Perform Action (Genvej: Enter Space)');
      });
    });

    describe('WHEN: the table overrides the shortcut label formatter through accessibilityText', () => {
      it('THEN: it writes the overridden label and keeps tracking text changes', async () => {
        service.configure({ accessibilityText: { shortcutLabel: ({ label, shortcutText }) => `${label}, ${shortcutText}` } });
        fixture.detectChanges();
        await fixture.whenStable();

        const button = queryRequired<HTMLButtonElement>(fixture, '[data-testid="service-btn"]');

        expect(button.getAttribute('aria-label')).toBe('Perform Action, Enter Space');

        host.text.set('Execute Row');
        fixture.detectChanges();
        await fixture.whenStable();
        await new Promise<void>((resolve) => setTimeout(resolve));
        fixture.detectChanges();

        expect(button.getAttribute('aria-label')).toBe('Execute Row, Enter Space');
      });
    });
  });
});

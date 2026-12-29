import { EnvironmentInjector, createEnvironmentInjector, provideZonelessChangeDetection } from '@angular/core';
import type { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NAT_EN_LOCALE_LABELS, NAT_TABLE_BUILT_IN_LOCALES } from '../common/accessibility.const';
import type { NatTableAccessibilityText, NatTableIntlConfig } from '../common/accessibility.type';
import { NAT_EN_CONTROLS_LOCALE_LABELS } from '../common/controls.const';
import type { NatTableAccessibilityPageSizeLabels, NatTableControlsIntl, NatTableControlsIntlConfig } from '../common/controls.type';
import { NAT_EN_RENDER_METRICS_LOCALE_LABELS } from '../common/render-metrics.const';
import type { NatTableRenderMetricsIntlConfig, NatTableRenderMetricsWidgetsIntl } from '../common/render-metrics.type';
import { pageSizeContext } from '../test-helpers/controls-contexts.helper';
import { expectDefined } from '../test-helpers/locale-copy.helper';
import { NAT_TABLE_INTL, provideNatTableLocales } from './accessibility.provider';
import { NAT_TABLE_CONTROLS_INTL, provideNatTableControlsLocales } from './controls.provider';
import { NAT_TABLE_RENDER_METRICS_INTL, provideNatTableRenderMetricsLocales } from './render-metrics.provider';

const configure = (...providers: Provider[]): void => {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection(), ...providers]
  });
};

const tableAccess = (intl: NatTableIntlConfig, localeId: string): NatTableAccessibilityText =>
  expectDefined(intl.locales?.[localeId]?.accessibilityText, localeId);

const controlsLocale = (intl: NatTableControlsIntlConfig, localeId: string): NatTableControlsIntl =>
  expectDefined(intl.locales?.[localeId], localeId);

const pageSizeLabels = (controls: NatTableControlsIntl): NatTableAccessibilityPageSizeLabels =>
  expectDefined(controls.pageSize?.accessibilityLabels, 'page size');

const renderMetricsWidgets = (intl: NatTableRenderMetricsIntlConfig, localeId: string): NatTableRenderMetricsWidgetsIntl =>
  expectDefined(intl.locales?.[localeId]?.renderMetrics, localeId);

const englishText = expectDefined(NAT_EN_LOCALE_LABELS.accessibilityText, 'English text');
const englishPageSizeAriaLabel =
  NAT_EN_CONTROLS_LOCALE_LABELS.pageSize?.accessibilityLabels?.pageSizeOptionAriaLabel?.(pageSizeContext);

afterEach(() => {
  TestBed.resetTestingModule();
});

describe('FEATURE: locale providers', () => {
  describe('GIVEN: the default table locale provider', () => {
    describe('WHEN: the table requests its dictionaries', () => {
      it('THEN: the built-in locales are registered', () => {
        configure(provideNatTableLocales());
        const tableIntl = TestBed.inject(NAT_TABLE_INTL);

        for (const localeId of Object.keys(NAT_TABLE_BUILT_IN_LOCALES)) {
          expect(tableIntl.locales?.[localeId]).toBeDefined();
        }
      });
    });
  });

  describe('GIVEN: a partial English page-size override', () => {
    describe('WHEN: resolving the page-size labels', () => {
      it('THEN: it merges the supplied group and option text with the default accessible name', () => {
        configure(
          provideNatTableControlsLocales({
            en: {
              pageSize: {
                groupAriaLabel: 'Invoices per page',
                accessibilityLabels: {
                  pageSizeOptionText: ({ pageSizeText }) => `${pageSizeText} invoices`
                }
              }
            }
          })
        );
        const en = controlsLocale(TestBed.inject(NAT_TABLE_CONTROLS_INTL), 'en');

        expect(en.pageSize).toMatchObject({ groupAriaLabel: 'Invoices per page' });
        expect(pageSizeLabels(en).pageSizeOptionText?.(pageSizeContext)).toBe('25 invoices');
        expect(pageSizeLabels(en).pageSizeOptionAriaLabel?.(pageSizeContext)).toBe(englishPageSizeAriaLabel);
      });
    });
  });

  describe('GIVEN: a custom locale for the table, controls and render metrics', () => {
    describe('WHEN: each provider is injected', () => {
      it('THEN: each domain exposes its own dictionary under the same id', () => {
        configure(
          provideNatTableLocales({ qa: { accessibilityText: { emptyState: 'QA empty state' } } }),
          provideNatTableControlsLocales({ qa: { search: { label: 'QA search' } } }),
          provideNatTableRenderMetricsLocales({ qa: { renderMetrics: { panel: { ariaLabel: 'QA render panel' } } } })
        );

        expect(tableAccess(TestBed.inject(NAT_TABLE_INTL), 'qa').emptyState).toBe('QA empty state');
        expect(controlsLocale(TestBed.inject(NAT_TABLE_CONTROLS_INTL), 'qa').search?.label).toBe('QA search');
        expect(renderMetricsWidgets(TestBed.inject(NAT_TABLE_RENDER_METRICS_INTL), 'qa').panel?.ariaLabel).toBe('QA render panel');
      });
    });
  });

  describe('GIVEN: parent and child providers overriding different English labels', () => {
    let child: EnvironmentInjector;

    beforeEach(() => {
      configure(
        provideNatTableLocales({
          en: { accessibilityText: { emptyState: 'Parent empty state', loadingState: 'Parent loading state' } }
        }),
        provideNatTableControlsLocales({ en: { pageSize: { groupAriaLabel: 'Parent page size' } } }),
        provideNatTableRenderMetricsLocales({ en: { renderMetrics: { panel: { ariaLabel: 'Parent render panel' } } } })
      );
      child = createEnvironmentInjector(
        [
          provideNatTableLocales({ en: { accessibilityText: { description: 'Child table description' } } }),
          provideNatTableControlsLocales({ en: { search: { label: 'Child search' } } }),
          provideNatTableRenderMetricsLocales({ en: { renderMetrics: { column: { header: 'Child render column' } } } })
        ],
        TestBed.inject(EnvironmentInjector)
      );
    });

    afterEach(() => child.destroy());

    describe('WHEN: the child requests the merged dictionaries', () => {
      it('THEN: table text inherits the parent states and built-in keyboard guidance', () => {
        const text = tableAccess(child.get(NAT_TABLE_INTL), 'en');

        expect(text.emptyState).toBe('Parent empty state');
        expect(text.loadingState).toBe('Parent loading state');
        expect(text.errorState).toBe(englishText.errorState);
        expect(text.description).toBe('Child table description');
        expect(text.keyboardInstructions).toBe(englishText.keyboardInstructions);
        expect(text.listKeyboardInstructions).toBe(englishText.listKeyboardInstructions);
      });

      it('THEN: the child search label preserves the inherited page-size labels', () => {
        const en = controlsLocale(child.get(NAT_TABLE_CONTROLS_INTL), 'en');

        expect(en.pageSize?.groupAriaLabel).toBe('Parent page size');
        expect(en.search).toMatchObject({ label: 'Child search' });
        expect(pageSizeLabels(en).pageSizeOptionAriaLabel?.(pageSizeContext)).toBe(englishPageSizeAriaLabel);
      });

      it('THEN: the child column header preserves the parent panel label and default units', () => {
        const metrics = renderMetricsWidgets(child.get(NAT_TABLE_RENDER_METRICS_INTL), 'en');

        expect(metrics).toMatchObject({
          panel: { ariaLabel: 'Parent render panel' },
          column: { header: 'Child render column', unitSuffix: NAT_EN_RENDER_METRICS_LOCALE_LABELS.renderMetrics?.column?.unitSuffix }
        });
      });
    });
  });
});

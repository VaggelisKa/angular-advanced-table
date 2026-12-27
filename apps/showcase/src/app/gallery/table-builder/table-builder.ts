import { Component, afterRenderEffect, computed, linkedSignal, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';

import { NatGrid, NatTableEmptyTemplate, NatTableErrorTemplate, NatTableLoadingTemplate } from 'ng-advanced-table';
import type { ColumnDef, NatTableQueryState, NatTableUserState, NatTableViewState } from 'ng-advanced-table';
import {
  NatTableColumnVisibility,
  NatTableExport,
  NatTablePagination,
  NatTableScrollControl,
  NatTableSurface,
  NatTableToolbar,
  NatToolbarItem
} from 'ng-advanced-table/components';

import { highlightElement } from '../../shared/prism.util';
import { TableSearch } from '../../ui/table-search/table-search';
import {
  DATA_STATE_PREVIEWS,
  DEFAULT_FLAGS,
  DEMO_DATA,
  DEMO_LOCALE_ID,
  DEMO_LOCALE_PROVIDERS,
  FEATURE_CATEGORIES,
  FEATURE_DESCRIPTORS,
  LOCALE_PREVIEWS,
  PRESETS,
  PRESET_DESCRIPTORS
} from './common';
import type {
  DataStatePreview,
  DemoItem,
  FeatureCategory,
  FeatureDescriptor,
  LocalePreview,
  PresetKey,
  TableBuilderColumnSizingMode,
  TableBuilderFlagKey,
  TableBuilderFlags
} from './common';
import { TableBuilderSizingMode } from './ui/table-builder-sizing-mode';
import {
  buildBuilderColumns,
  buildComponentSource,
  buildSeedState,
  buildTemplateSource,
  pickQueryState,
  pickViewState,
  reconcileToggleState,
  resolvePreviewData,
  resolvePreviewDataStatus,
  resolvePreviewError,
  toBuilderColumnFlags
} from './utils';

@Component({
  selector: 'app-table-builder',
  imports: [
    NatGrid,
    NatTableSurface,
    TableSearch,
    TableBuilderSizingMode,
    NatTableColumnVisibility,
    NatTableExport,
    NatToolbarItem,
    NatTablePagination,
    NatTableScrollControl,
    NatTableToolbar,
    NatTableLoadingTemplate,
    NatTableEmptyTemplate,
    NatTableErrorTemplate
  ],
  providers: DEMO_LOCALE_PROVIDERS,
  templateUrl: './table-builder.html',
  styleUrl: './table-builder.css'
})
export class TableBuilderPage {
  protected readonly flags = signal<TableBuilderFlags>(DEFAULT_FLAGS);

  protected readonly demoLocaleId = DEMO_LOCALE_ID;

  protected readonly featureCategories = FEATURE_CATEGORIES;
  protected readonly presets = PRESET_DESCRIPTORS;
  private readonly featureDescriptors = FEATURE_DESCRIPTORS;

  private readonly codeElement = viewChild<ElementRef<HTMLElement>>('codeEl');

  protected readonly activeTab = signal<'html' | 'ts'>('html');

  protected readonly copied = signal(false);

  protected readonly data: DemoItem[] = DEMO_DATA;

  // Preview only: the generated code ships a `dataStatus` signal defaulting to 'success'.
  protected readonly dataStatePreviews = DATA_STATE_PREVIEWS;
  protected readonly previewState = signal<DataStatePreview>('live');

  // Preview only: the generated snippet always ships the Danish setup.
  protected readonly localePreviews = LOCALE_PREVIEWS;
  protected readonly previewLocale = signal<LocalePreview>('da');
  protected readonly surfaceLocale = computed(() =>
    this.flags().withLocalization && this.previewLocale() === 'da' ? this.demoLocaleId : undefined
  );

  // `undefined` when on, so that the field inherits the search labels of the active locale.
  protected readonly searchLabel = computed(() => (this.flags().withLocalization ? undefined : 'Search rows'));
  protected readonly searchPlaceholder = computed(() => (this.flags().withLocalization ? undefined : "Try 'Alpha' or 'Security'..."));

  protected readonly previewData = computed(() => resolvePreviewData(this.flags().withDataStates, this.previewState(), this.data));
  protected readonly previewDataStatus = computed(() => resolvePreviewDataStatus(this.flags().withDataStates, this.previewState()));
  protected readonly previewError = computed(() => resolvePreviewError(this.flags().withDataStates, this.previewState()));

  protected readonly previewColumnLocale = computed<LocalePreview>(() =>
    this.flags().withLocalization && this.previewLocale() === 'da' ? 'da' : 'en'
  );

  protected readonly columns = computed<ColumnDef<DemoItem, unknown>[]>(() =>
    buildBuilderColumns(toBuilderColumnFlags(this.flags()), this.previewColumnLocale())
  );

  // Toggles and presets reseed it, user interaction writes the split signals.
  private readonly seedState = signal<Partial<NatTableUserState>>(buildSeedState(DEFAULT_FLAGS));
  protected readonly tableQuery = linkedSignal<Partial<NatTableQueryState>>(() => pickQueryState(this.seedState()));
  protected readonly tableState = linkedSignal<Partial<NatTableViewState>>(() => pickViewState(this.seedState()));
  private readonly combinedState = computed<Partial<NatTableUserState>>(() => ({ ...this.tableQuery(), ...this.tableState() }));

  protected readonly generatedHtml = computed(() => buildTemplateSource(this.flags()));

  protected readonly generatedTs = computed(() => buildComponentSource(this.flags(), this.combinedState()));

  protected readonly activeCode = computed(() => {
    const sources = { html: this.generatedHtml, ts: this.generatedTs };

    return sources[this.activeTab()]();
  });

  public constructor() {
    afterRenderEffect(() => {
      // Tracked, because Prism has to run again after Angular writes textContent.
      this.activeCode();

      const codeElement = this.codeElement()?.nativeElement;

      if (codeElement) {
        highlightElement(codeElement);
      }
    });
  }

  protected featuresFor(category: FeatureCategory): FeatureDescriptor[] {
    return this.featureDescriptors.filter((feature) => feature.category === category);
  }

  protected toggleFeature(key: TableBuilderFlagKey): void {
    const next = !this.flags()[key];

    this.flags.update((current) => ({ ...current, [key]: next }));
    this.seedState.set(reconcileToggleState(this.combinedState(), key, next));
  }

  protected readonly setColumnSizingMode = (mode: TableBuilderColumnSizingMode): void =>
    this.flags.update((current) => ({ ...current, columnSizingMode: mode }));

  protected applyPreset(key: PresetKey): void {
    const presetFlags = PRESETS[key];

    this.flags.set(presetFlags);
    this.seedState.set(buildSeedState(presetFlags));
  }

  protected setTab(tab: 'html' | 'ts'): void {
    this.activeTab.set(tab);
  }

  protected copyCode(): void {
    navigator.clipboard
      .writeText(this.activeCode())
      .then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 2000);
      })
      .catch(() => {
        this.copied.set(false);
      });
  }
}

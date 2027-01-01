## Locale providers

Generated table copy resolves from the `ng-advanced-table/locale` entry point. Add only the providers for the entry points you use.

```ts
provideNatTableLocales(...);
provideNatTableControlsLocales(...);
provideNatTableRenderMetricsLocales(...);
```

Core table copy, companion UI controls, and render-metrics utilities have separate locale sections so applications can adopt them independently. The `provideNatTable*Locales(...)` helpers register locale dictionaries. Use the corresponding `provideNatTable*Intl(...)` helper when an application supplies a partial override rather than a map keyed by locale id.

## Built-in locales

English is registered by default. The translated dictionaries are opt-in: import the ones the application uses and pass them to the `provideNatTable*Locales(...)` helper for each domain in play, so an application bundles only the languages it ships. Select a registered locale per table with `[locale]` on `NatTableSurface`; tables without it use English.

| Locale id  | Language         | Exported dictionaries                                                                          |
| ---------- | ---------------- | ---------------------------------------------------------------------------------------------- |
| `en`       | English          | `NAT_EN_LOCALE_LABELS`, `NAT_EN_CONTROLS_LOCALE_LABELS`, `NAT_EN_RENDER_METRICS_LOCALE_LABELS` |
| `da`       | Danish           | `NAT_DA_LOCALE_LABELS`, `NAT_DA_CONTROLS_LOCALE_LABELS`, `NAT_DA_RENDER_METRICS_LOCALE_LABELS` |
| `fi`       | Finnish          | `NAT_FI_LOCALE_LABELS`, `NAT_FI_CONTROLS_LOCALE_LABELS`, `NAT_FI_RENDER_METRICS_LOCALE_LABELS` |
| `nb`, `no` | Norwegian Bokmål | `NAT_NB_LOCALE_LABELS`, `NAT_NB_CONTROLS_LOCALE_LABELS`, `NAT_NB_RENDER_METRICS_LOCALE_LABELS` |
| `sv`       | Swedish          | `NAT_SV_LOCALE_LABELS`, `NAT_SV_CONTROLS_LOCALE_LABELS`, `NAT_SV_RENDER_METRICS_LOCALE_LABELS` |

```ts
import {
  NAT_DA_CONTROLS_LOCALE_LABELS,
  NAT_DA_LOCALE_LABELS,
  NAT_SV_CONTROLS_LOCALE_LABELS,
  NAT_SV_LOCALE_LABELS,
  provideNatTableControlsLocales,
  provideNatTableLocales
} from 'ng-advanced-table/locale';

providers: [
  provideNatTableLocales({
    da: NAT_DA_LOCALE_LABELS,
    sv: NAT_SV_LOCALE_LABELS
  }),
  // Only when using ng-advanced-table/components.
  provideNatTableControlsLocales({
    da: NAT_DA_CONTROLS_LOCALE_LABELS,
    sv: NAT_SV_CONTROLS_LOCALE_LABELS
  })
];
```

Ids resolve by [RFC 4647 lookup](https://www.rfc-editor.org/rfc/rfc4647#section-3.4): an exact match wins, otherwise the id is truncated one subtag at a time. Matching ignores case, so `DA-DK` reaches the same dictionary as `da-DK`. Registering `da` therefore covers `da-DK`, and a region-specific dictionary can be registered alongside it when the wording differs:

```ts
provideNatTableLocales({
  da: NAT_DA_LOCALE_LABELS,
  // Exact ids win over the base language. Every entry is filled in from
  // English, never from `da`, so a region entry restates the dictionary it
  // specializes rather than only the keys that differ from it.
  'da-DK': {
    ...NAT_DA_LOCALE_LABELS,
    accessibilityText: { ...NAT_DA_LOCALE_LABELS.accessibilityText, emptyState: 'Ingen rækker' }
  }
});
```

Truncation only follows subtags, so ids that share no prefix need registering separately. `no` and `nb` are the common case. The Norwegian macrolanguage id is not a subtag of Bokmål:

```ts
provideNatTableLocales({ nb: NAT_NB_LOCALE_LABELS, no: NAT_NB_LOCALE_LABELS });
```

Nynorsk (`nn`) is a separate written standard and is not covered by the Bokmål dictionary.

An unregistered locale id falls back to English, as does any key a registered dictionary leaves out, so a partial override never produces an empty label. Development builds warn once per id when the **table** dictionary is missing; companion controls and render-metrics copy fall back silently, so register every domain the application renders. A locale id set only to drive number formatting can register an empty entry, `{ 'de-DE': {} }`, to keep English copy without the warning. That fallback is also how built-in copy is overridden: an entry merges onto the locale id it names, so `provideNatTableLocales({ en: { accessibilityText: { emptyState: 'No rows' } } })` replaces one string and keeps the rest. Numbers in generated copy are formatted with `Intl.NumberFormat` for the active locale id.

The built-in dictionaries cover generated copy only. Instance copy such as `accessibleName`, captions, column headers, and `meta.label` stays consumer-owned. See [Static column definitions](#static-column-definitions).

## Provider forms

All three intl providers accept the same three source forms: a static configuration, an Angular signal containing the current configuration, or a dependency-injection factory returning either form. Their `provideNatTable*Locales(...)` convenience providers likewise accept a static locale map, a signal containing one, or a factory returning either form.

### Static configuration

Static copy is the right option when it will not change while an injector is alive.

```ts
import { provideNatTableIntl } from 'ng-advanced-table/locale';

providers: [
  provideNatTableIntl({
    accessibilityText: {
      emptyState: 'No rows',
      loadingState: 'Loading rows'
    }
  })
];
```

### Dependency-injection factory

A provider factory runs once inside an Angular injection context. It can inject a translation service, but returning a plain object intentionally captures a synchronous snapshot.

```ts
import { inject } from '@angular/core';
import { provideNatTableIntl } from 'ng-advanced-table/locale';

providers: [
  provideNatTableIntl(() => {
    const translate = inject(TranslateService);

    return {
      accessibilityText: {
        emptyState: translate.instant('table.empty'),
        loadingState: translate.instant('table.loading')
      }
    };
  })
];
```

Use this form for services that are injectable but whose copy does not need to update in the lifetime of the provider scope.

### Signal-backed configuration

Return a signal when copy can change at runtime. The factory still runs once, but the signal it returns remains live for that injector.

```ts
import { computed, inject } from '@angular/core';
import { provideNatTableIntl } from 'ng-advanced-table/locale';

providers: [
  provideNatTableIntl(() => {
    const translations = inject(TableTranslations);

    return computed(() => ({
      accessibilityText: {
        emptyState: translations.text('table.empty'),
        loadingState: translations.text('table.loading'),
        errorState: translations.text('table.error')
      }
    }));
  })
];
```

The same pattern applies to `provideNatTableControlsIntl(...)` and `provideNatTableRenderMetricsIntl(...)`. A signal can also be passed directly when it is already available where application providers are assembled.

```ts
provideNatTableControlsIntl(controlsIntlSignal);
```

Reactive locale maps use the convenience providers in the same way:

```ts
provideNatTableLocales(() => tableLocalesSignal);
provideNatTableControlsLocales(controlsLocalesSignal);
provideNatTableRenderMetricsLocales(() => renderMetricsLocalesSignal);
```

Prefer creating mutable signals per application or injector. Do not keep request-specific translation state in a module-global signal in an SSR application.

## How reactive copy reaches the table

Angular dependency injection resolves and caches each locale provider once. The library keeps the returned signal instead of taking its current value as a snapshot:

```text
consumer signal
  -> reactive parent/child provider merge
  -> table or control locale computed
  -> visible labels, accessible names, and formatters
```

The injected token remains one stable configuration object. Reading its locale dictionaries from a library `computed(...)` reads the latest provider signal value, so Angular records the dependency. When the consumer signal changes, Angular invalidates the provider merge and the affected table computations. The provider factory, injector, table component, controller state, focus, and DOM node do not need to be recreated.

## Provider source snapshot semantics

Each signal value is the complete current override for its injector scope:

- A new value replaces the previous local override; provider emissions are not accumulated as patches.
- Omitting a field that existed in the previous value removes that local override, revealing the closest parent value or built-in default.
- The library performs no deep comparison and does not observe nested mutation.
- Angular's source-signal equality decides whether the source invalidates. With the default equality, setting the same object reference again is not an update.
- A consumer-provided computed signal may use custom equality; the provider honors that decision and does not add another equality policy.

Publish immutable replacement objects with `set(...)` or `update(...)`:

```ts
intl.set({
  accessibilityText: {
    emptyState: 'No matching rows'
  }
});

// The previous emptyState override is removed; it now falls back.
intl.set({
  accessibilityText: {
    loadingState: 'Loading translated rows'
  }
});
```

## Observable-backed translation services

Adapt an Observable to a signal inside the provider factory with Angular's [`toSignal`](https://angular.dev/ecosystem/rxjs-interop) API.

```ts
import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { provideNatTableControlsIntl } from 'ng-advanced-table/locale';

providers: [
  provideNatTableControlsIntl(() => {
    const translations = inject(TranslationService);
    const errors = inject(TranslationErrorReporter);

    return toSignal(
      translations.tableControls$.pipe(
        map((copy) => ({
          pager: {
            accessibilityLabels: {
              previousPageAriaLabel: copy.previousPage,
              nextPageAriaLabel: copy.nextPage
            }
          }
        })),
        catchError((error: unknown) => {
          errors.report(error);
          return of({});
        })
      ),
      { initialValue: {} }
    );
  })
];
```

Calling `toSignal` inside the provider factory gives it the provider's injection context, so Angular disposes the subscription with that injector. Handle Observable errors before returning the signal: an unhandled Observable error is thrown when `toSignal` is read and could otherwise surface from a table template.

The provider does not add an async state machine around the adapted signal. The adapter determines whether a reload retains the last successful value, temporarily exposes `{}`, or emits another fallback. If it exposes `{}` during a reload, generated copy temporarily falls back to the parent or built-in locale and may visibly change. Retain the last good value in the adapter when that flicker is undesirable.

## Promise-backed translation loaders

Adapt asynchronous loading to a synchronous signal before returning it. Angular [`resource`](https://angular.dev/guide/signals/resource) is a good fit when the request depends on a reactive locale id.

```ts
import { computed, inject, resource } from '@angular/core';
import { provideNatTableRenderMetricsIntl } from 'ng-advanced-table/locale';

providers: [
  provideNatTableRenderMetricsIntl(() => {
    const loader = inject(LocaleLoader);
    const locale = inject(LocaleState).locale;

    const bundle = resource({
      params: () => locale(),
      loader: ({ params }) => loader.loadRenderMetrics(params),
      id: 'nat-render-metrics-intl'
    });

    return computed(() => (bundle.hasValue() ? bundle.value() : {}));
  })
];
```

Every provider signal must always expose a synchronous configuration value. Recommended async behavior is:

- During initial loading, return `{}` so the closest parent or built-in English copy remains available.
- On success, replace the whole local override atomically.
- During a reload, retain the last successful value where possible to avoid visible-label and accessible-name flicker.
- On failure, report the error in the consumer adapter and retain the last good value or return a safe fallback.
- On completion, retain the latest successful value.

The locale provider does not use the table's `dataStatus` for translation loading. `dataStatus` continues to describe table data only.

Core, controls, and render-metrics sources settle independently. Updating them from separate asynchronous requests can temporarily produce mixed-language copy. For an atomic language switch, load one application translation bundle and derive all three provider signals from that single bundle value.

For SSR, create sources per application injector so requests cannot share mutable locale state. Passing a signal directly does not make that signal injector-local: a module-global signal remains shared by every injector that receives it. Prefer a provider factory that reads request-scoped state. A static or synchronously seeded signal renders deterministically. For asynchronous copy, either preload/transfer the resolved value (a resource `id` can participate in SSR transfer) or ensure server and client render the same fallback first and update after hydration.

## Provider hierarchy and precedence

Nested locale providers remain reactive and merge with the latest value from their parent:

```text
built-in English
  -> application provider
    -> route provider
      -> component provider
```

A child can override only the fields it owns while continuing to receive updates to other fields from its parent. Sibling injectors stay isolated. Runtime precedence remains:

```text
per-instance explicit labels
  > closest provider override
  > parent provider overrides
  > selected locale dictionary
  > built-in English defaults
```

For an atomic language switch across core, controls, and render metrics, derive all three provider signals from the same application translation-bundle signal.

## Renderer-specific announcement copy

`nat-list` has items and fields where `nat-grid` has rows and columns, so a few announcement keys come in pairs. The list key wins for a list; when it is absent the list falls back to the shared key, so a table-only override still reaches both renderers.

| Shared key               | List key                     | Announces                     |
| ------------------------ | ---------------------------- | ----------------------------- |
| `tableSummary`           | `listSummary`                | `aria-describedby` summary    |
| `columnVisibilityChange` | `listColumnVisibilityChange` | A field being shown or hidden |
| `pageSizeChange`         | `listPageSizeChange`         | A page-size change            |
| `pageChange`             | `listPageChange`             | A page change                 |

```ts
provideNatTableIntl({
  accessibilityText: {
    listPageChange: ({ pageText, pageCountText }) => `Side ${pageText} af ${pageCountText}.`
  }
});
```

Because the built-in English dictionary already supplies the list keys, overriding only the shared key leaves lists on the built-in list copy. An `undefined` override also falls back to the built-in copy. To retarget both renderers with one formatter, set both keys to it:

```ts
provideNatTableIntl({
  accessibilityText: {
    pageChange: sharedPageChange,
    listPageChange: sharedPageChange
  }
});
```

## Runtime locale changes

The active locale id and the available locale dictionaries are separate reactive inputs:

- `[locale]` on `NatTableSurface` selects the dictionary for one table.
- Signal-backed locale providers update the dictionaries and generated copy available in their injector scope.

Keeping them separate allows two tables to select different locales. Bind the current locale id to the surface and return reactive provider configurations when either can change at runtime.

## Static column definitions

Reactive providers update generated table copy and Angular controls automatically. Static TanStack column definitions remain snapshots.

`withRenderMetricsColumn(...)` captures its header, `meta.label`, pending label, formatter, and cell closure when it constructs a column. Capture the live provider config during construction, pass it to the helper, and rebuild the columns from a `computed(...)`:

```ts
import { computed } from '@angular/core';

import { injectNatTableRenderMetricsIntl } from 'ng-advanced-table/locale';
import { withRenderMetricsColumn } from 'ng-advanced-table/render-metrics';

private readonly renderMetricsIntl = injectNatTableRenderMetricsIntl();

readonly columns = computed(() =>
  withRenderMetricsColumn(baseColumns(), this.metricsStore, {
    locale: this.localeId(),
    intlConfig: this.renderMetricsIntl
  })
);
```

`injectNatTableRenderMetricsIntl()` must run in an injection context, such as a component field initializer. The helper reads its live `locales` getter while the computed is evaluating, so both locale-id changes and provider-signal changes rebuild the definitions.

The same rule applies to consumer-owned translated column headers and `meta.label`: read the consumer translation signal in the computed and pass the current strings to the column builder. The library does not mutate existing column definitions behind the consumer.

## Pages the browser translates

A translator such as Google Translate in Chrome replaces the text on the page with its own. Angular keeps updating the text it drew, which is no longer on the page, so a value that changes after the translation keeps showing the old one. This affects every `{{ value }}` in an Angular app, including table and list cells.

If the app ships its own translations, or the rows hold names, codes, and numbers, turn translation off for the table. Its cells then always show the current value:

```html
<nat-grid [columns]="columns" [data]="orders()" accessibleName="Orders" translate="no" />
```

To keep the rest of the table translatable, use a [cell template](/docs/columns#cell-templates) for each column whose values change:

```html
<nat-grid [columns]="columns" [data]="orders()" accessibleName="Orders">
  <!-- Never translated. -->
  <ng-template let-value="value" natTableCell="total">
    <span translate="no">{{ value }}</span>
  </ng-template>
  <!-- Translated, and replaced when the value changes. -->
  <ng-template let-value="value" natTableCell="status">
    <span [textContent]="value"></span>
  </ng-template>
</nat-grid>
```

With `[textContent]`, a new value shows in its original language, and the browser may not translate it again.

Cell templates only cover the cells. The summary and announcements that screen readers use still stop updating, so prefer `translate="no"` on the table when its rows change.

## Accessible names

When visible text changes, keep visible words inside accessible names. This matters for toolbar controls, selection checkboxes, export buttons, render-metrics controls, and custom icon-only buttons.

A copy-only provider update changes visible labels and accessible names together. It preserves the existing table/controller state, DOM nodes, open menus, and focused control. It does not create a live-region announcement by itself; the next sorting, filtering, pagination, resizing, reordering, or selection interaction uses the latest announcement formatter.

That stability guarantee assumes structural keys remain stable. Replacing option identifiers, adding or removing options, or otherwise changing control structure can legitimately create or remove DOM nodes. Applications making structural locale changes are responsible for the resulting focus transition.

## Column labels

`meta.label` is used by summaries, live announcements, companion controls, header actions, selection/export helpers, and custom sort indicators. Localize it whenever the column header is localized, and rebuild the column definition when that label changes.

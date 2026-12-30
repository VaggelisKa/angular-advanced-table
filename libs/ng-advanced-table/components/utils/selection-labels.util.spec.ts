import {
  NAT_DA_CONTROLS_LOCALE_LABELS,
  NAT_FI_CONTROLS_LOCALE_LABELS,
  NAT_NB_CONTROLS_LOCALE_LABELS,
  NAT_SV_CONTROLS_LOCALE_LABELS,
  NAT_TABLE_BUILT_IN_CONTROLS_LOCALES,
  resolveNatTableControlsIntl
} from 'ng-advanced-table/locale';
import type { NatTableControlsIntlConfig } from 'ng-advanced-table/locale';

import { resolveSelectionLabels } from './selection-labels.util';

const shipped: NatTableControlsIntlConfig = {
  locales: {
    ...NAT_TABLE_BUILT_IN_CONTROLS_LOCALES,
    da: NAT_DA_CONTROLS_LOCALE_LABELS,
    fi: NAT_FI_CONTROLS_LOCALE_LABELS,
    nb: NAT_NB_CONTROLS_LOCALE_LABELS,
    sv: NAT_SV_CONTROLS_LOCALE_LABELS
  }
};

const selectRowAriaLabel = ({ rowId }: { readonly rowId: string }): string => `Pick ${rowId}`;

const configs: readonly (readonly [name: string, config: NatTableControlsIntlConfig])[] = [
  ['the shipped languages', shipped],
  ['no languages', {}],
  ['an empty registry', { locales: {} }],
  ['a language without selection labels', { locales: { ...shipped.locales, da: { toolbar: { toolbarLabel: 'Værktøjer' } } } }],
  ['English without selection labels', { locales: { en: {}, da: NAT_DA_CONTROLS_LOCALE_LABELS } }],
  [
    'a language that only names rows',
    { locales: { ...shipped.locales, da: { selection: { accessibilityLabels: { selectRowAriaLabel } } } } }
  ],
  [
    'a language with labels that are undefined',
    {
      locales: {
        ...shipped.locales,
        da: { selection: { accessibilityLabels: { selectAllAriaLabel: undefined, selectRowAriaLabel: undefined } } }
      }
    }
  ],
  [
    'changed English labels',
    { locales: { en: { selection: { accessibilityLabels: { selectAllAriaLabel: 'Pick all', selectRowAriaLabel } } } } }
  ],
  [
    'a language with its own region',
    { locales: { ...shipped.locales, 'da-DK': { selection: { accessibilityLabels: { selectAllAriaLabel: 'Alle' } } } } }
  ]
];

describe('FEATURE: labels of the selection checkboxes', () => {
  describe.each(configs)('GIVEN: %s', (_name, config) => {
    describe('WHEN: the labels of a language are resolved', () => {
      it.each(['en', 'EN', 'en-GB', 'da', 'da-DK', 'DA-dk', 'fi', 'nb', 'sv-SE-u-co-phonebk', 'zz', ''])(
        'THEN: "%s" gives the same labels as resolving those of every control',
        (localeId) => {
          const labels = resolveSelectionLabels(config, localeId);

          expect(labels).toStrictEqual(resolveNatTableControlsIntl(config, localeId).selection?.accessibilityLabels);
        }
      );
    });
  });
});

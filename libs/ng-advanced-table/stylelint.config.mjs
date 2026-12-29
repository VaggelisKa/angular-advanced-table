// `list-item-areas` is not a copy: `NatList` sets it from its fields.
const INTERNAL_COPY = String.raw`/var\(\s*--nat-[\w-]+,\s*var\(\s*--sys-nat-(?!table-list-item-areas\b)/`;

const NO_DEFAULT = String.raw`/var\(\s*--nat-[\w-]+\s*\)/`;

export default {
  extends: ['../../stylelint.config.mjs'],
  rules: {
    // `cell-max-lines` is the exception: it hands `meta.cellMaxLines` to the cell.
    'property-disallowed-list': [
      ['/^--nat-(table|list)-(?!cell-max-lines$)/'],
      {
        message:
          'A public token declared here overrides the value a consumer set on an ancestor (#243). Declare a --sys-nat-* token, or put a default in components/theme.css.'
      }
    ],
    'declaration-property-value-disallowed-list': [
      { '/.+/': [INTERNAL_COPY, NO_DEFAULT] },
      { message: 'Read a public token once and follow it with its default look, such as `var(--nat-table-toolbar-gap, 12px)`.' }
    ]
  },
  overrides: [
    {
      files: ['components/theme.css'],
      rules: { 'property-disallowed-list': null, 'declaration-property-value-disallowed-list': null }
    },
    {
      // The card is headless: without a theme it draws nothing.
      files: ['components/feature/table-surface/table-surface.css'],
      rules: { 'declaration-property-value-disallowed-list': [{ '/.+/': [INTERNAL_COPY] }] }
    }
  ]
};

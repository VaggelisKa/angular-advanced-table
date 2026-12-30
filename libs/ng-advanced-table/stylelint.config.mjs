// `list-item-areas` is not a copy: `NatList` sets it from its fields.
const INTERNAL_COPY = String.raw`/var\(\s*--nat-[\w-]+,\s*var\(\s*--sys-nat-(?!table-list-item-areas\b)/`;

const NO_DEFAULT = String.raw`/var\(\s*--nat-[\w-]+\s*\)/`;

const NESTED = String.raw`(?:[^()]|\((?:[^()]|\([^()]*\))*\))*`;
const REST_OF_COMPOUND = String.raw`(?:[\w.:-]|\[[^\]]*\]|\(${NESTED}\))*`;

// Chromium goes through every cell on each key press for this.
const TABLE_WIDE_HAS = String.raw`/(?:\.table-region|\.data-table|:host|\btable|\btbody)${REST_OF_COMPOUND}:has\((?!\s*[>+~]\s*[^\s,]+\))/`;

// WebKit goes through the whole page for this.
const FOCUS_HAS_BEFORE_DESCENDANT = String.raw`/:has\((?=${NESTED}:focus)${NESTED}\)${REST_OF_COMPOUND}(?:\s*[>+~]|\s+[\w.:[*#])/`;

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
    ],
    'selector-disallowed-list': [
      [TABLE_WIDE_HAS, FOCUS_HAS_BEFORE_DESCENDANT],
      {
        message:
          'This slows down every arrow key. Look at direct children only (`:has(> …)`), or put `:has(:focus…)` on the element that it styles.'
      }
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

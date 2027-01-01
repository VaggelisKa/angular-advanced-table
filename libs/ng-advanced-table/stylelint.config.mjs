// `list-item-areas` is not a copy: `NatList` sets it from its fields.
const INTERNAL_COPY = String.raw`/var\(\s*--nat-[\w-]+,\s*var\(\s*--sys-nat-(?!table-list-item-areas\b)/`;

const NO_DEFAULT = String.raw`/var\(\s*--nat-[\w-]+\s*\)/`;

const NESTED = String.raw`(?:[^()]|\((?:[^()]|\([^()]*\))*\))*`;
const REST_OF_COMPOUND = String.raw`(?:[\w.:-]|\[[^\]]*\]|\(${NESTED}\))*`;

// Chromium goes through every cell on each key press for this.
const TABLE_WIDE_HAS = String.raw`/(?:\.table-region|\.data-table|:host|\btable|\btbody)${REST_OF_COMPOUND}:has\((?!\s*[>+~]\s*[^\s,]+\))/`;

// WebKit goes through the whole page for this.
const FOCUS_HAS_BEFORE_DESCENDANT = String.raw`/:has\((?=${NESTED}:focus)${NESTED}\)${REST_OF_COMPOUND}(?:\s*[>+~]|\s+[\w.:[*#])/`;

// The handle of one column has the class too.
const INSIDE_RESIZING = /(?<!\.column-resize-handle)\.is-resizing(?![\w-])(?:[^,]*[^\s,>+~])?\s+[^\s,>+~]/;

const TABLE_OR_REGION = String.raw`/(?::host|\.table-region|\.data-table|\.has-sticky-header)(?![\w-])(?:(?!::)[\w.:-]|\[[^\]]*\]|\(${NESTED}\))*\s*(?:,|$)/`;

const MAKES_STACKING_CONTEXT = [
  'backdrop-filter',
  'clip-path',
  'contain',
  'filter',
  'isolation',
  '/^mask/',
  'mix-blend-mode',
  'opacity',
  'perspective',
  'rotate',
  'scale',
  'transform',
  'translate',
  'will-change',
  'z-index'
];

const NAMES_NO_SIDE = '/^(?!.*(?:left|right))/';

export default {
  extends: ['../../stylelint.config.mjs'],
  plugins: ['stylelint-plugin-use-baseline', './stylelint.reduced-motion.mjs'],
  rules: {
    'nat/reduced-motion': true,
    'max-nesting-depth': [0, { message: 'The other rules here read whole selectors, so write them out.' }],
    // Safari 17.2 has everything in it, 17.0 nearly everything. Anything else needs an `@supports` block
    // (#384), or a place here if the table works without it or the build adds the prefix.
    'plugin/use-baseline': [
      true,
      {
        available: 2023,
        ignoreProperties: {
          'accent-color': ['/./'],
          'backdrop-filter': ['/./'],
          'forced-color-adjust': ['/./'],
          'overflow-anchor': ['/./'],
          'overscroll-behavior': ['/./'],
          'scrollbar-gutter': ['/./'],
          'user-select': ['/./']
        },
        ignoreAtRules: ['property']
      }
    ],
    'property-layout-mappings': ['flow-relative', { ignoreProperties: [NAMES_NO_SIDE] }],
    'value-keyword-layout-mappings': 'flow-relative',
    'rule-selector-property-disallowed-list': [
      { [TABLE_OR_REGION]: MAKES_STACKING_CONTEXT },
      {
        message: 'This can make the table a stacking context, so that a menu in a cell ends up below the page around the table (#520).'
      }
    ],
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
      [TABLE_WIDE_HAS, FOCUS_HAS_BEFORE_DESCENDANT, INSIDE_RESIZING],
      {
        message: (selector) =>
          INSIDE_RESIZING.test(selector)
            ? 'This can restyle every cell when a resize starts and ends (#539). Style the region or its direct children only.'
            : 'This slows down every arrow key. Look at direct children only (`:has(> …)`), or put `:has(:focus…)` on the element that it styles.'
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

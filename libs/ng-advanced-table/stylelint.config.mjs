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
    ]
  },
  overrides: [
    {
      files: ['components/theme.css'],
      rules: { 'property-disallowed-list': null }
    }
  ]
};

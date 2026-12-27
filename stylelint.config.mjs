import { stylelint } from 'lint-suite/stylelint';

export default {
  ...stylelint,
  // lint-suite ships an overrides-only config, and Stylelint errors with "No rules found" on a root
  // config without rules.
  rules: {},
  ignoreFiles: ['**/dist/**', '**/nx/**', '**/coverage/**', '**/node_modules/**'],
  overrides: [
    ...stylelint.overrides,
    {
      files: ['**/*.css', '**/*.scss'],
      rules: {
        'selector-pseudo-element-no-unknown': [true, { ignorePseudoElements: ['ng-deep'] }],
        'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['host', 'host-context'] }],
        'selector-type-no-unknown': [true, { ignore: ['custom-elements'], ignoreTypes: ['markdown'] }]
      }
    }
  ]
};

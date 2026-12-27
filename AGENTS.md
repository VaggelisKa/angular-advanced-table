Only rules that lint, tests, the build, or the surrounding code will not teach you belong here.

## Version Plans

- Changes to library behavior, public API, docs, examples, or tests need a plan in `.nx/version-plans/`; showcase-only changes do not. If an unreleased plan already covers the work, update it instead of adding a second one.
- Name the package in the frontmatter (`ng-advanced-table: patch`), never `__default__`.
- Versioning is not SemVer. Breaking changes ship as `minor` (or `patch` for a fix) and start the plan body with `**Breaking:**`. Never write a `major` plan unless the user asks for one.

## Library

- Search and filter controls, data fetching, and breakpoint handling belong to the consuming app. Do not add them to the library.
- Never declare a public `--nat-table-*` or `--nat-list-*` token on a component host: it silently overrides the value a consumer set on an ancestor (#243). Defaults belong in `components/theme.css`.
- Support iOS 17+ and Safari 17+. CI only runs Chrome, so check newer CSS and platform features yourself and add a fallback.
- Meet WCAG AA, including keyboard and focus behavior that axe cannot detect.

## Comments

- Do not comment what the code, names, types or tests already say, or what changed: no narration, section labels, change notes or restated signatures. Write a comment only for a reason or contract that would otherwise be lost, in as few words as it takes.
- When a comment would state a rule, enforce the rule with a type, a lint rule or a test instead.
- On exported inputs and types, keep defaults, units and accepted values in the doc comment. Editors show it, and `.d.ts` files drop initializers.

## Checks

- Fix the code when a check fails. Do not disable a lint rule, raise a size budget, record more work in `tools/render-work-baseline.json`, or lower a coverage threshold to pass; if one has to move, give the reason in the PR body.
- Locate elements in tests by `data-testid`, adding one if needed, even where older specs use CSS classes.

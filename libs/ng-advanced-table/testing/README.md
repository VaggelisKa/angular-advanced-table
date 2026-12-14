# ng-advanced-table testing contracts

Internal, test-only TypeScript contract mirror for the `ng-advanced-table` package. Spec files import it through a relative path such as `../testing` and drift-check production types against a canonical definition with `Equal<>`.

It is never bundled or published. Nothing in any entry point's production source imports it, so ng-packagr never reaches it, and `tsconfig.lib.json` excludes this folder. Production code must not import from `testing/`, or these contracts would leak into the published declarations.

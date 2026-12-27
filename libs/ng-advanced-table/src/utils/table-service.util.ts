/** A renderer cannot work without the service, so this throws in every mode, not only dev mode. */
export const requireNatTableService = <TService>(service: TService | null, selector: string): TService => {
  if (service === null) {
    throw new Error(
      `[ng-advanced-table] <${selector}> could not find a NatTableService. Wrap it in <nat-table-surface> ` +
        `(ng-advanced-table/components), or add providers: [NatTableService] to a host component or directive.`
    );
  }

  return service;
};

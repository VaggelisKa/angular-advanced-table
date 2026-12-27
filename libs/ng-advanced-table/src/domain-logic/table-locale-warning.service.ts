import { Injectable } from '@angular/core';

/**
 * Application-scoped rather than module-scoped: two Angular applications sharing this bundle each
 * warn for their own misconfiguration, and the ids are released with the application injector.
 */
@Injectable({ providedIn: 'root' })
export class NatTableLocaleWarningState {
  private readonly warnedLocaleIds = new Set<string>();

  /** `true` for the caller that should emit the warning, `false` once the id has been reported. */
  public claim(localeId: string): boolean {
    if (this.warnedLocaleIds.has(localeId)) {
      return false;
    }

    this.warnedLocaleIds.add(localeId);

    return true;
  }
}

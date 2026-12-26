import { Injectable, computed, inject, linkedSignal, signal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { DEFAULT_TABLE_STATE } from '../common/table-state.const';
import type { NatTableUserState } from '../common/table-state.type';
import { DEFAULT_SURFACE_CONFIG, UNDEFINED_AS_VALUE_KEYS } from '../common/table-surface-config.const';
import type { NatTableSurfaceConfig, NatTableSurfaceSources } from '../common/table-surface-config.type';
import type { NatTableUiController } from '../common/ui-controller.type';
import { NAT_TABLE_KEYBINDINGS } from '../hotkey-a11y/common/keybindings.const';
import { createNatTableKeyboard, mergeNatTableKeybindings } from '../hotkey-a11y/utils/keybindings.util';
import { resolveReportedState } from '../utils/reported-state.util';
import { normalizeSortingState } from '../utils/sorting.util';
import { mergeUncontrolledState, resolveControlledState, resolveSeedState } from '../utils/state-seed.util';
import { hasConfigValueChanged, isManualMode } from '../utils/surface-config.util';

const USER_STATE_KEYS = Object.keys(DEFAULT_TABLE_STATE) as readonly (keyof NatTableUserState)[];

/**
 * The per-surface state manager. Owns the one copy of the table view state
 * that every renderer under the surface reads and writes, plus the surface
 * configuration and companion-control registrations.
 *
 * Data flows one way around it:
 * - the initiator (`NatTableSurface`) links its input signals with `connect()`
 *   and listens to `stateChanges` to drive its outputs;
 * - renderers read `state` and the configuration signals, and write user
 *   intent back with `commitState()`.
 *
 * Because the state lives here rather than in a renderer, swapping
 * `<nat-grid>` for `<nat-list>` keeps uncontrolled state too.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-surface state, provided by NatTableSurface (providers: [NatTableService]), not root.
@Injectable()
export class NatTableService<TData extends RowData = RowData> {
  // ─── Configuration (linked through `connect`, or set through `configure`) ───

  private readonly config = signal<NatTableSurfaceConfig>(DEFAULT_SURFACE_CONFIG);
  private readonly sources = signal<NatTableSurfaceSources>({});

  /** A linked source wins over a configured value; `undefined` from a source falls back to the default. */
  private select<K extends keyof NatTableSurfaceConfig>(key: K): Signal<NatTableSurfaceConfig[K]> {
    return computed(
      () => {
        const source = this.sources()[key];
        const value = source ? source() : this.config()[key];

        return value === undefined && !UNDEFINED_AS_VALUE_KEYS.has(key) ? DEFAULT_SURFACE_CONFIG[key] : value;
      },
      { equal: (current, next) => !hasConfigValueChanged(key, current, next) }
    );
  }

  /** Slices the initiator controls through `[(query)]` and `[(state)]`; a slice left `undefined` is owned here. */
  public readonly controlledState = this.select('state');
  /** One-time seed for the slices this service owns. */
  public readonly initialState = this.select('initialState');
  public readonly mode = this.select('mode');
  public readonly manualPageCount = this.select('manualPageCount');
  public readonly enableAnnouncements = this.select('enableAnnouncements');
  public readonly stickyHeader = this.select('stickyHeader');
  public readonly enableMultiSort = this.select('enableMultiSort');
  public readonly locale = this.select('locale');
  public readonly accessibilityText = this.select('accessibilityText');
  public readonly columnResizeMode = this.select('columnResizeMode');
  public readonly columnSizingMode = this.select('columnSizingMode');
  public readonly enableColumnResizing = this.select('enableColumnResizing');
  public readonly enableReordering = this.select('enableReordering');
  public readonly enableSorting = this.select('enableSorting');
  public readonly enablePinning = this.select('enablePinning');
  public readonly direction = this.select('direction');
  /** Keybindings set on the surface, before the global `provideNatTableKeybindings()` merge. */
  public readonly surfaceKeybindings = this.select('keybindings');

  public readonly manualPagination = computed(() => isManualMode(this.mode(), 'pagination'));
  public readonly manualSorting = computed(() => isManualMode(this.mode(), 'sorting'));
  public readonly manualFiltering = computed(() => isManualMode(this.mode(), 'filtering'));

  private readonly globalKeybindings = inject(NAT_TABLE_KEYBINDINGS, { optional: true }) ?? {};
  public readonly keybindings = computed(() => mergeNatTableKeybindings(this.surfaceKeybindings(), this.globalKeybindings));
  public readonly keyboard = computed(() => createNatTableKeyboard(this.keybindings()));

  // ─── View state ───

  /**
   * The state this service owns. It also takes in every controlled value as it
   * changes, so a slice the consumer releases keeps its last controlled value
   * instead of the one owned before control started.
   */
  private readonly ownedState = linkedSignal<Partial<NatTableUserState>, NatTableUserState>({
    source: () => this.controlledState(),
    computation: (controlled, previous) => resolveControlledState(controlled, previous?.value ?? DEFAULT_TABLE_STATE)
  });

  private readonly seeded = signal(false);
  private readonly lastCommit = signal<NatTableUserState | null>(null);
  /** The controlled state when `lastCommit` was reported. */
  private reportBase: Partial<NatTableUserState> = {};
  private touchedKeys: ReadonlySet<keyof NatTableUserState> = new Set();

  /**
   * The state `seedState` reported. A change made while the renderer mounts
   * replaces it in `stateChanges` before the initiator reads that.
   *
   * @internal Initiator-only.
   */
  public seedReport: NatTableUserState | null = null;

  /**
   * The single source of table view state: each slice comes from the
   * controlled `[(query)]`/`[(state)]` bindings when set, otherwise from the state this
   * service owns. Renderers apply their own read-time gating (search
   * registration, selection mode, column normalization) on top.
   */
  public readonly state = computed(() => resolveControlledState(this.controlledState(), this.ownedState()));

  /** @internal Whether the owned state has been seeded from `initialState`. Renderer-only. */
  public readonly hasSeededState = this.seeded.asReadonly();

  /**
   * The latest committed (or seed-reported) state, including proposed values for
   * controlled slices. The initiator diffs it to emit one output per changed slice.
   */
  public readonly stateChanges = this.lastCommit.asReadonly();

  /**
   * Returns the slices committed since the last call, then clears them. Commits
   * batched before the initiator reads `stateChanges` all count, so a request
   * followed by another commit in the same tick is not lost. Lets the initiator
   * emit a repeated request for a controlled slice the consumer did not accept.
   *
   * @internal Initiator-only.
   */
  public takeStateChangeSlices(): ReadonlySet<keyof NatTableUserState> {
    const touched = this.touchedKeys;

    this.touchedKeys = new Set();

    return touched;
  }

  // ─── Active controller and companion registrations ───

  private readonly controllerSignal = signal<NatTableUiController<TData> | null>(null);
  /** Mounted renderers' controllers, oldest first; the newest is active. */
  private controllers: readonly NatTableUiController<TData>[] = [];
  public readonly controller = this.controllerSignal.asReadonly();

  private readonly paginationRegistrations = signal(0);
  public readonly hasPagination = computed(() => this.paginationRegistrations() > 0);

  private readonly searchRegistrations = signal(0);
  public readonly hasSearch = computed(() => this.searchRegistrations() > 0);

  // ─── Initiator API ───

  /**
   * Links initiator signals (the surface inputs) so every configuration read
   * follows them directly, with no effect copying values in between. A linked
   * key ignores `configure()` for that key.
   */
  public connect(sources: NatTableSurfaceSources): void {
    this.sources.update((current) => ({ ...current, ...sources }));
  }

  /**
   * Sets configuration values, for a host without signals to link. Keys left out of `config` keep their value, and
   * `undefined` leaves a boolean or mode option unchanged; for
   * `manualPageCount`, `locale`, and `direction` it is a real value.
   */
  public configure(config: Partial<NatTableSurfaceConfig>): void {
    const current = this.config();
    let next: Record<string, unknown> | null = null;

    for (const key of Object.keys(config) as (keyof NatTableSurfaceConfig)[]) {
      const value = config[key];

      if (value === undefined && !UNDEFINED_AS_VALUE_KEYS.has(key)) {
        continue;
      }

      if (hasConfigValueChanged(key, current[key], value)) {
        (next ??= { ...current })[key] = value;
      }
    }

    if (next) {
      this.config.set(next as NatTableSurfaceConfig);
    }
  }

  // ─── Renderer API ───

  /**
   * Seeds the owned state from `initialState` once per service. Returns
   * `false` when it was already seeded, so a renderer mounting after a swap
   * keeps the current state instead of resetting it.
   *
   * `report` gives the renderer's resolved view of the seed, which goes to the
   * initiator through `stateChanges` but is not stored: owning the expanded
   * column order would pin the columns seen at mount over later `[columns]`.
   *
   * @internal Renderer-only; consumers write state through the controller or `[(query)]`/`[(state)]`.
   */
  public seedState(report?: () => NatTableUserState): boolean {
    if (this.seeded()) {
      return false;
    }

    const seed = resolveSeedState(this.initialState(), DEFAULT_TABLE_STATE);
    const normalized = { ...seed, sorting: normalizeSortingState(seed.sorting, this.enableMultiSort()) };

    // Controlled slices are owned at their bound value, so releasing one keeps it.
    this.ownedState.set(resolveControlledState(untracked(this.controlledState), normalized));
    this.seeded.set(true);
    this.seedReport = report ? report() : untracked(this.state);
    this.report(this.seedReport, []);

    return true;
  }

  /**
   * Commits a fully resolved next state. The uncontrolled slices of `stored`
   * (defaults to `next`) are kept here; `next` goes to the initiator through
   * `stateChanges`, which writes controlled slices back through `[(query)]`/`[(state)]`.
   * With `touched` (the slices the change set), only those report `next`; the
   * others keep their last reported value (see `resolveReportedState`).
   *
   * @internal Renderer-only; consumers write state through the controller or `[(query)]`/`[(state)]`.
   */
  public commitState(
    next: NatTableUserState,
    stored: NatTableUserState = next,
    touched?: Partial<Record<keyof NatTableUserState, unknown>>
  ): void {
    // Untracked: a commit made from an effect must not make that effect depend on the state it writes.
    untracked(() => {
      const controlled = this.controlledState();

      this.ownedState.update((owned) => mergeUncontrolledState(owned, stored, controlled));
      this.report(
        touched ? resolveReportedState(next, touched, this.lastCommit(), this.reportBase, controlled) : next,
        touched ? USER_STATE_KEYS.filter((key) => touched[key] !== undefined) : USER_STATE_KEYS
      );
    });
  }

  private report(state: NatTableUserState, touched: readonly (keyof NatTableUserState)[]): void {
    this.reportBase = untracked(this.controlledState);
    this.touchedKeys = new Set([...this.touchedKeys, ...touched]);
    this.lastCommit.set(state);
  }

  /** @internal Renderer-only. */
  public setController(controller: NatTableUiController<TData> | null): void {
    if (controller) {
      this.controllers = [...this.controllers.filter((entry) => entry !== controller), controller];
    }

    this.controllerSignal.set(controller);
  }

  /** @internal Renderer-only. */
  public clearController(controller: NatTableUiController<TData>): void {
    this.controllers = this.controllers.filter((entry) => entry !== controller);
    // Another renderer still mounted under this service takes over, so scoped controls stay connected.
    this.controllerSignal.update((current) => (current === controller ? (this.controllers.at(-1) ?? null) : current));
  }

  // ─── Companion registrations ───

  public registerPagination(): void {
    this.paginationRegistrations.update((count) => count + 1);
  }

  public unregisterPagination(): void {
    this.paginationRegistrations.update((count) => Math.max(0, count - 1));
  }

  public registerSearch(): void {
    this.searchRegistrations.update((count) => count + 1);
  }

  public unregisterSearch(): void {
    this.searchRegistrations.update((count) => Math.max(0, count - 1));
  }
}

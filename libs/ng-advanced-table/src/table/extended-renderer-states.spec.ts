import { Component, TemplateRef, computed, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { Signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatTableClosedPopupExit } from '../cell-interaction/closed-popup-exit.service';
import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { NatTableCellControlManager } from '../cell-interaction/table-cell-control-manager.service';
import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import type {
  NatTableDataStatus,
  NatTableEmptyTemplateContext,
  NatTableErrorTemplateContext,
  NatTableLoadingTemplateContext
} from '../common/table-status.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { NatTableLoadingTemplate } from '../ui/table-status-templates.directive';
import { NatGrid } from './table';

type Row = { readonly id: string };
type RendererName = 'nat-grid' | 'nat-list' | 'nat-table';
type Loading = NatTableLoadingTemplateContext<Row>;
type Empty = NatTableEmptyTemplateContext<Row>;
type Failed = NatTableErrorTemplateContext<Row>;

type StateMembers = {
  readonly messages: Signal<string>[];
  readonly templates: [Signal<TemplateRef<Loading> | null>, Signal<TemplateRef<Empty> | null>, Signal<TemplateRef<Failed> | null>];
  readonly contexts: [Signal<Loading>, Signal<Empty>, Signal<Failed>];
};

const DEFAULT_MESSAGES = ['Loading rows.', 'No rows match the current view.', 'Rows could not be loaded.'];

@Component({
  selector: 'nat-extended-states-host',
  imports: [NatGrid, NatList, NatTable, NatTableLoadingTemplate],
  providers: [NatTableService],
  template: `
    @switch (renderer()) {
      @case ('nat-grid') {
        <nat-grid [columns]="columns" [data]="[]" [dataStatus]="dataStatus()" [error]="error()" accessibleName="Rows">
          <ng-template natTableLoading>Loading</ng-template>
        </nat-grid>
      }
      @case ('nat-table') {
        <nat-table [columns]="columns" [data]="[]" [dataStatus]="dataStatus()" [error]="error()" accessibleName="Rows">
          <ng-template natTableLoading>Loading</ng-template>
        </nat-table>
      }
      @default {
        <nat-list [columns]="columns" [data]="[]" [dataStatus]="dataStatus()" [error]="error()" accessibleName="Rows">
          <ng-template natTableLoading>Loading</ng-template>
        </nat-list>
      }
    }
  `
})
class ExtendedStatesHost {
  public readonly renderer = signal<RendererName>('nat-grid');
  public readonly dataStatus = signal<NatTableDataStatus>('loading');
  public readonly error = signal(new Error('Offline'));
  public readonly grid = viewChild<NatGrid<Row>>(NatGrid);
  public readonly table = viewChild<NatTable<Row>>(NatTable);
  public readonly list = viewChild<NatList<Row>>(NatList);
  protected readonly columns: ColumnDef<Row, unknown>[] = [{ accessorKey: 'id', header: 'Id' }];
}

/** Apps read these protected members in a class that extends the renderer. The types here are the published ones. */
class ExtendedGrid extends NatGrid<Row> {
  public static read(renderer: NatGrid<Row> | undefined): StateMembers {
    const members = renderer as ExtendedGrid;

    return {
      messages: [members.resolvedLoadingState, members.resolvedEmptyState, members.resolvedErrorState],
      templates: [members.loadingTemplateRef, members.emptyTemplateRef, members.errorTemplateRef],
      contexts: [members.loadingTemplateContext, members.emptyTemplateContext, members.errorTemplateContext]
    };
  }
}

class ExtendedTable extends NatTable<Row> {
  public static read(renderer: NatTable<Row> | undefined): StateMembers {
    const members = renderer as ExtendedTable;

    return {
      messages: [members.resolvedLoadingState, members.resolvedEmptyState, members.resolvedErrorState],
      templates: [members.loadingTemplateRef, members.emptyTemplateRef, members.errorTemplateRef],
      contexts: [members.loadingTemplateContext, members.emptyTemplateContext, members.errorTemplateContext]
    };
  }
}

class ExtendedList extends NatList<Row> {
  protected override readonly stateTemplateView: Signal<{
    readonly templateRef: TemplateRef<unknown>;
    readonly context: Empty | Failed | Loading;
  } | null> = computed(() => null);

  public static read(renderer: NatList<Row> | undefined): {
    readonly messages: Signal<string>[];
    readonly state: string[] | null;
    readonly template: unknown;
  } {
    const list = renderer as ExtendedList;
    const view = list.stateView();
    const state: 'empty' | 'error' | 'loading' | undefined = view?.state;

    return {
      messages: [list.resolvedLoadingState, list.resolvedEmptyState, list.resolvedErrorState],
      state: view && state ? [state, view.className, view.testId, view.message] : null,
      template: list.stateTemplateView()
    };
  }
}

@Component({
  selector: 'nat-own-table',
  template: '{{ bodyColumns().length }}',
  providers: [NatTableA11yService, NatTableCellErrors, NatTableState]
})
class OwnTable extends NatTable<Row> {
  protected override readonly visibleColumns = computed(() => []);
}

@Component({
  selector: 'nat-own-list',
  template: '{{ stateView()?.message }}',
  providers: [NatTableA11yService, NatTableCellControlManager, NatTableClosedPopupExit, NatTableMousePress, NatTableState]
})
class OwnList extends NatList<Row> {
  protected override readonly resolvedLoadingState = computed(() => 'Own text');
}

class ExtendedService extends NatTableService {
  public override takeStateChangeSlices(): ReadonlySet<keyof NatTableUserState> {
    return super.takeStateChangeSlices();
  }
}

const createHost = async (renderer: RendererName): Promise<ComponentFixture<ExtendedStatesHost>> => {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

  const fixture = TestBed.createComponent(ExtendedStatesHost);

  fixture.componentInstance.renderer.set(renderer);
  await fixture.whenStable();

  return fixture;
};

const readAll = (signals: readonly Signal<unknown>[]): unknown[] => signals.map((read) => read());

describe('FEATURE: state members for classes that extend a renderer', () => {
  describe.each(['nat-grid', 'nat-table'] as const)('GIVEN: a class that extends %s', (renderer) => {
    describe('WHEN: it reads the state members', () => {
      it('THEN: they hold the message, template and context of every state', async () => {
        const fixture = await createHost(renderer);
        const { componentInstance: host } = fixture;
        const { messages, templates, contexts } =
          renderer === 'nat-grid' ? ExtendedGrid.read(host.grid()) : ExtendedTable.read(host.table());
        const counts = { visibleRowsValue: 0, totalRowsValue: 0, visibleColumnsValue: 1, filtered: false };

        expect(readAll(messages)).toStrictEqual(DEFAULT_MESSAGES);
        expect(templates[0]()).toBeInstanceOf(TemplateRef);
        expect(readAll(templates.slice(1))).toStrictEqual([null, null]);
        expect(contexts[0]()).toMatchObject({ ...counts, $implicit: 'loading', status: 'loading' });
        expect(contexts[1]()).toMatchObject({ ...counts, $implicit: 'empty', status: 'empty' });
        expect(contexts[2]()).toMatchObject({ ...counts, $implicit: host.error(), status: 'error', error: host.error() });

        const error = new Error('Timeout');

        host.error.set(error);
        await fixture.whenStable();

        expect(contexts[2]()).toMatchObject({ ...counts, $implicit: error, status: 'error', error });
      });
    });
  });

  describe('GIVEN: a class that extends nat-list', () => {
    describe('WHEN: loading fails', () => {
      it('THEN: its state members change from the loading to the error state', async () => {
        const fixture = await createHost('nat-list');
        const { componentInstance: host } = fixture;
        const loading = ExtendedList.read(host.list());

        expect(readAll(loading.messages)).toStrictEqual(DEFAULT_MESSAGES);
        expect(loading.state).toStrictEqual([
          'loading',
          'list-state list-state-loading',
          'nat-list-loading-state',
          DEFAULT_MESSAGES[0]
        ]);
        expect(loading.template).toMatchObject({ context: { $implicit: 'loading', status: 'loading' } });

        host.dataStatus.set('error');
        await fixture.whenStable();

        const failed = ExtendedList.read(host.list());

        expect(failed.state).toStrictEqual(['error', 'list-state list-state-error', 'nat-list-error-state', DEFAULT_MESSAGES[2]]);
        expect(failed.template).toBeNull();
      });
    });
  });

  describe('GIVEN: a component that extends a renderer with its own template', () => {
    const renderOwn = async (renderer: typeof OwnList | typeof OwnTable): Promise<string | null> => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), NatTableService] });

      const fixture = TestBed.createComponent<OwnList | OwnTable>(renderer);

      fixture.componentRef.setInput('columns', [{ accessorKey: 'id', header: 'Id' }]);
      fixture.componentRef.setInput('data', []);
      fixture.componentRef.setInput('dataStatus', 'loading');
      await fixture.whenStable();

      return (fixture.nativeElement as HTMLElement).textContent;
    };

    describe('WHEN: it overrides a member that other members read', () => {
      it('THEN: those members use the override', async () => {
        await expect(renderOwn(OwnTable)).resolves.toBe('0');

        TestBed.resetTestingModule();

        await expect(renderOwn(OwnList)).resolves.toBe('Own text');
      });
    });
  });

  describe('GIVEN: a class that extends NatTableService', () => {
    describe('WHEN: it overrides the method that takes the changed slices', () => {
      it('THEN: it can call the original', () => {
        TestBed.configureTestingModule({ providers: [ExtendedService] });

        expect(TestBed.inject(ExtendedService).takeStateChangeSlices().size).toBe(0);
      });
    });
  });
});

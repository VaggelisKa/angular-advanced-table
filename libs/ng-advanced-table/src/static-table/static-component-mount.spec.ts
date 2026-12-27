import type { ComponentRef } from '@angular/core';
import { Component, DestroyRef, OutputEmitterRef, inject, input, output, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { flexRenderComponent } from '@tanstack/angular-table';

import { ContentHost, custom, doneColumn, idColumn } from '../test-helpers/static-content-host.helper';
import { Aliased } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const created = vi.fn();
const destroyed = vi.fn();
const write = vi.fn((value: number) => value * 10);

@Component({ selector: 'test-score', template: '<span data-testid="score">{{ score() }}</span>' })
class Score {
  public readonly score = input.required<number, number>({ transform: write });

  public constructor() {
    created();
    inject(DestroyRef).onDestroy(destroyed);
  }
}

@Component({
  selector: 'test-score-button',
  host: { 'data-testid': 'score-button' },
  template: '<button data-testid="score" type="button" (click)="picked.emit(score())">{{ score() }}</button>'
})
class ScoreButton extends Score {
  public readonly picked = output<number>();
}

describe('FEATURE: Angular components in static callback cells', () => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const scores = (): string[] => queryAll(fixture, '[data-testid="score"]').map((node) => node.textContent.trim());

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe.each([
    { rows: 200, columns: 10, components: 2 },
    { rows: 100, columns: 8, components: 7 }
  ])('GIVEN: $rows rows of $columns columns with $components component cells each', ({ rows, columns, components }) => {
    describe('WHEN: one value changes repeatedly, then all records are copied and reversed', () => {
      it('THEN: it writes only the edited input and keeps each instance until close', { timeout: 20_000 }, async () => {
        const inputs = vi.spyOn(Object.getPrototypeOf(fixture.componentRef) as ComponentRef<unknown>, 'setInput');
        const total = rows * components;
        const fields = Array.from({ length: columns - 1 }, (_, index) => (index ? `c${index}` : 'done'));

        host.columns.set([
          idColumn,
          ...fields.map((accessorKey, index) => {
            const column = { accessorKey, header: accessorKey, size: 132 };

            return index < components
              ? custom(column, ({ getValue }) => flexRenderComponent(Score, { inputs: { score: getValue<number>() } }))
              : column;
          })
        ]);
        host.rows.set(
          Array.from({ length: rows }, (_, index) => ({
            ...Object.fromEntries(fields.map((key, position) => [key, index * columns + position])),
            id: String(index),
            done: index * columns,
            owner: { name: '' }
          }))
        );
        await fixture.whenStable();
        expect(scores()).toHaveLength(total);
        expect(created).toHaveBeenCalledTimes(total);
        expect(write).toHaveBeenCalledTimes(total);
        expect(inputs).toHaveBeenCalledTimes(total);

        write.mockClear();
        inputs.mockClear();

        for (let done = 1; done <= 9; done++) {
          host.rows.update((records) => records.with(0, { ...records[0], done }));
          await fixture.whenStable();
          expect(write).toHaveBeenCalledTimes(done);
          expect(inputs).toHaveBeenCalledTimes(done);
          expect(write).toHaveBeenLastCalledWith(done);
        }

        host.rows.update((records) => records.map((item) => ({ ...item })));
        await fixture.whenStable();
        host.rows.update((records) => records.toReversed());
        await fixture.whenStable();
        expect(scores().at(-components)).toBe('90');
        expect(write).toHaveBeenCalledTimes(9);
        expect(inputs).toHaveBeenCalledTimes(9);
        expect(created).toHaveBeenCalledTimes(total);
        expect(destroyed).not.toHaveBeenCalled();

        fixture.destroy();
        expect(destroyed).toHaveBeenCalledTimes(total);
      });
    });
  });

  describe('GIVEN: an aliased input', () => {
    describe('WHEN: the callback switches between the property and its template name', () => {
      it('THEN: it compares against the last value written under either name', async () => {
        host.columns.set([
          custom(doneColumn, ({ row }) => {
            const { done } = row.original;

            return flexRenderComponent(Aliased, { inputs: done === 3 ? ({ renamed: done } as never) : { value: done } });
          })
        ]);
        await fixture.whenStable();
        const [cell] = queryAll(fixture, '[data-testid="nat-table-cell-done"]');

        expect(cell.textContent.trim()).toBe('1');

        for (const done of [3, 1]) {
          host.rows.update((rows) => rows.with(0, { ...rows[0], done }));
          await fixture.whenStable();
          expect(cell.textContent.trim()).toBe(String(done));
        }
      });
    });
  });

  describe('GIVEN: a transform that fails on a new value', () => {
    describe('WHEN: the table receives that value again', () => {
      it('THEN: it clears just the failed instance and retries the write on its replacement', async () => {
        const first = vi.fn();
        const second = vi.fn();
        const listener = signal<((value: number) => void) | undefined>(first);

        host.columns.set([
          custom(doneColumn, ({ row }) =>
            flexRenderComponent(ScoreButton, { inputs: { score: row.original.done }, outputs: { picked: listener() } })
          )
        ]);
        await fixture.whenStable();
        const [button, neighbor] = queryAll(fixture, '[data-testid="score"]');

        button.click();
        listener.set(undefined);
        await fixture.whenStable();
        button.click();
        expect(first).toHaveBeenCalledExactlyOnceWith(10);
        write.mockImplementationOnce(() => {
          throw new Error('invalid score');
        });
        listener.set(second);
        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 3 }));
        await expect(fixture.whenStable()).rejects.toThrow('invalid score');
        expect(scores()).toStrictEqual(['20']);
        expect(destroyed).toHaveBeenCalledTimes(1);
        neighbor.click();

        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(scores()).toStrictEqual(['30', '20']);
        expect(queryAll(fixture, '[data-testid="score"]')[1]).toBe(neighbor);
        expect(created).toHaveBeenCalledTimes(3);
        expect(write.mock.calls).toStrictEqual([[1], [2], [3], [3]]);
        queryAll(fixture, '[data-testid="score"]')[0].click();
        expect(second.mock.calls).toStrictEqual([[20], [30]]);
        expect(first).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe.each([
    { kind: 'inherited', bound: true },
    { kind: 'non-enumerable', bound: true },
    { kind: 'own', bound: true },
    { kind: 'inherited', bound: false },
    { kind: 'non-enumerable', bound: false }
  ])('GIVEN: a published output with a $kind replacement and initial listener $bound', ({ kind, bound }) => {
    describe('WHEN: fresh component definitions reuse the replacement on consecutive row changes', () => {
      it('THEN: the same button emits once to the current handler after each change', async () => {
        const subscribe = vi.spyOn(OutputEmitterRef.prototype, 'subscribe');
        const first = vi.fn();
        const second = vi.fn();
        const replacement: { picked?: (value: number) => void } = {};

        if (kind === 'inherited') Object.setPrototypeOf(replacement, { picked: second });
        else Object.defineProperty(replacement, 'picked', { value: second, enumerable: kind === 'own' });

        host.rows.update(([row]) => [row]);
        host.columns.set([
          custom(doneColumn, ({ row }) =>
            flexRenderComponent(ScoreButton, {
              inputs: { score: row.original.done },
              outputs: row.original.done === 1 ? { picked: bound ? first : undefined } : replacement
            })
          )
        ]);
        await fixture.whenStable();
        const [button] = queryAll(fixture, '[data-testid="score"]');

        button.click();

        for (const done of [2, 3]) {
          host.rows.update(([row]) => [{ ...row, done }]);
          await fixture.whenStable();
          expect(queryAll(fixture, '[data-testid="score"]')[0]).toBe(button);
          button.click();
        }

        const component = fixture.debugElement.query(By.css('[data-testid="score-button"]')).componentInstance as ScoreButton;

        expect(subscribe.mock.contexts.filter((emitter) => emitter === component.picked)).toHaveLength(1);
        expect(first).toHaveBeenCalledTimes(Number(bound));
        expect(second.mock.calls).toStrictEqual([[20], [30]]);
      });
    });
  });

  describe('GIVEN: a callback with an input read from a getter', () => {
    describe('WHEN: the app edits and then deletes bindings on a cached definition', () => {
      it('THEN: it uses the latest bindings and keeps the last input after deletion', async () => {
        const subscribe = vi.spyOn(OutputEmitterRef.prototype, 'subscribe');
        const read = vi.fn(() => 1);
        const first = vi.fn();
        const second = vi.fn();
        const inputs: { score?: number } = {};
        const outputs: { picked?: (value: number) => void } = { picked: undefined };
        const definition = flexRenderComponent(ScoreButton, { inputs, outputs });

        Object.defineProperty(inputs, 'score', { get: read, configurable: true, enumerable: true });
        host.rows.update(([row]) => [row]);
        host.columns.set([custom(doneColumn, () => definition)]);
        await fixture.whenStable();
        const [button] = queryAll(fixture, '[data-testid="score"]');
        const component = fixture.debugElement.query(By.css('[data-testid="score-button"]')).componentInstance as ScoreButton;
        const subscriptions = (): number => subscribe.mock.contexts.filter((emitter) => emitter === component.picked).length;

        expect(subscriptions()).toBe(1);
        outputs.picked = first;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(subscriptions()).toBe(1);
        button.click();
        expect(first).toHaveBeenCalledExactlyOnceWith(10);
        delete inputs.score;
        inputs.score = 2;
        outputs.picked = second;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        button.click();
        expect(second).toHaveBeenCalledExactlyOnceWith(20);

        delete inputs.score;
        delete outputs.picked;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        button.click();
        expect(button.textContent).toBe('20');
        expect(read).toHaveBeenCalledTimes(2);
        expect(subscriptions()).toBe(1);
        expect(second).toHaveBeenCalledTimes(1);
        expect(first).toHaveBeenCalledTimes(1);
        expect(created).toHaveBeenCalledTimes(1);

        Object.setPrototypeOf(outputs, { picked: first });
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        button.click();
        expect(first.mock.calls).toStrictEqual([[10], [20]]);
        expect(second).toHaveBeenCalledTimes(1);
        expect(subscriptions()).toBe(1);
      });
    });

    describe('WHEN: records are copied, edited, removed and the table is closed', () => {
      it('THEN: it reads each result once, transforms only changes and destroys each instance once', async () => {
        const read = vi.fn((value: number) => value);

        host.columns.set([
          custom(doneColumn, ({ row }) =>
            flexRenderComponent(Score, {
              inputs: {
                get score(): number {
                  return read(row.original.done);
                }
              }
            })
          )
        ]);
        await fixture.whenStable();
        expect(scores()).toStrictEqual(['10', '20']);
        expect(created).toHaveBeenCalledTimes(2);
        expect(read).toHaveBeenCalledTimes(2);
        expect(write).toHaveBeenCalledTimes(2);

        host.rows.update((rows) => rows.map((row) => ({ ...row })));
        await fixture.whenStable();
        expect(read).toHaveBeenCalledTimes(4);
        expect(write).toHaveBeenCalledTimes(2);

        host.rows.update(([a, b]) => [{ ...a, done: 3 }, b]);
        await fixture.whenStable();
        expect(scores()).toStrictEqual(['30', '20']);
        expect(read).toHaveBeenCalledTimes(6);
        expect(write.mock.calls).toStrictEqual([[1], [2], [3]]);
        expect(destroyed).not.toHaveBeenCalled();

        host.rows.update(([a]) => [a]);
        await fixture.whenStable();
        expect(scores()).toStrictEqual(['30']);
        expect(destroyed).toHaveBeenCalledTimes(1);
        fixture.destroy();
        expect(created).toHaveBeenCalledTimes(2);
        expect(destroyed).toHaveBeenCalledTimes(2);
      });
    });
  });
});

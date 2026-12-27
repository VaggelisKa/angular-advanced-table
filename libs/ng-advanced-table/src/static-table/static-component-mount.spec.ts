import { Component, DestroyRef, inject, input, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import { ContentHost, custom, doneColumn } from '../test-helpers/static-content-host.helper';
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

  describe('GIVEN: a callback with an input read from a getter', () => {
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

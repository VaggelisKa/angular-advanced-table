import { Component, input, output, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import { ContentHost, Emitter, custom, doneColumn, idColumn } from '../test-helpers/static-content-host.helper';
import { Units } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const transform = vi.fn((score: number) => score * 10);

@Component({
  selector: 'test-cached-score',
  template: '<button data-testid="cached-score" type="button" (click)="picked.emit(score())">{{ score() }}</button>'
})
class CachedScore {
  public readonly score = input.required<number, number>({ transform });
  public readonly picked = output<number>();
}

describe.each([false, true])('FEATURE: Cached callback results with immutableRows set to %s', (immutable) => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
    host.immutable.set(immutable);
    host.rows.update(([row]) => [row]);
  });

  describe('GIVEN: a callback that reuses a component definition beside an unchanged text value', () => {
    describe('WHEN: one signal changes the input, the listener or both', () => {
      it('THEN: the component stays mounted and each evaluation reads the input once', async () => {
        const first = vi.fn<(id: string) => void>();
        const second = vi.fn<(id: string) => void>();
        const current = signal(1);
        let id = '';
        const read = vi.fn(() => id);
        const outputs: { picked?: (id: string) => void } = { picked: first };
        const definition = flexRenderComponent(Emitter, {
          inputs: {
            get id() {
              return read();
            }
          },
          outputs
        });
        const callback = vi.fn(() => {
          const value = current();

          id = value === 1 ? 'a' : 'b';
          outputs.picked = [first, second, undefined][value - 1];

          return definition;
        });
        const text = vi.fn(() => String(current() > 0));
        const button = (): HTMLElement => queryAll(fixture, '[data-testid="emitter"]')[0];

        host.columns.set([custom(doneColumn, callback), custom(idColumn, text)]);
        await fixture.whenStable();
        const original = button();

        expect(callback).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledTimes(1);
        original.click();
        expect(first).toHaveBeenCalledExactlyOnceWith('a');

        for (const step of [2, 3]) {
          current.set(step);
          await fixture.whenStable();
          expect(callback).toHaveBeenCalledTimes(step);
          expect(read).toHaveBeenCalledTimes(step);
          expect(text).toHaveBeenCalledTimes(step);
          expect(button()).toBe(original);
          original.click();
          expect(first).toHaveBeenCalledTimes(1);
          expect(second).toHaveBeenCalledExactlyOnceWith('b');
        }

        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(callback).toHaveBeenCalledTimes(4);
        expect(read).toHaveBeenCalledTimes(4);
        expect(button()).toBe(original);
      });
    });
  });

  describe('GIVEN: a cached component whose input getter can throw', () => {
    describe('WHEN: a signal changes while hidden, then breaks and repairs the input', () => {
      it('THEN: the table leaves hidden cells alone, clears the failure and restores the current value', async () => {
        const current = signal(1);
        let value = 0;
        const read = vi.fn(() => {
          if (value < 0) throw new Error('invalid quantity');

          return value;
        });
        const definition = flexRenderComponent(Units, {
          inputs: {
            get value() {
              return read();
            }
          }
        });
        const render = vi.fn(() => {
          value = current();

          return definition;
        });
        const amounts = (): string[] => queryAll(fixture, '[data-testid="units"]').map((node) => node.textContent);

        host.columns.set([custom(doneColumn, render), idColumn]);
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['1']);

        host.state.set({ columnVisibility: { done: false } });
        current.set(2);
        await fixture.whenStable();
        expect(amounts()).toHaveLength(0);
        expect(render).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledTimes(1);

        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['2']);

        current.set(-1);
        await expect(fixture.whenStable()).rejects.toThrow('invalid quantity');
        expect(amounts()).toHaveLength(0);
        current.set(4);
        await fixture.whenStable();
        expect(amounts()).toStrictEqual(['4']);
        expect(render).toHaveBeenCalledTimes(4);
        expect(read).toHaveBeenCalledTimes(4);
      });
    });
  });

  describe('GIVEN: a transform that republishes a cached component with a different listener', () => {
    describe('WHEN: the input changes once', () => {
      it('THEN: the new listener receives the transformed value without triggering another write', async () => {
        const first = vi.fn();
        const second = vi.fn();
        const state = signal({ score: 1, picked: first });
        const inputs = { score: 1 };
        const outputs = { picked: first };
        const result = flexRenderComponent(CachedScore, { inputs, outputs });
        const render = vi.fn(() => {
          inputs.score = state().score;
          outputs.picked = state().picked;

          return result;
        });
        const button = (): HTMLElement => queryAll(fixture, '[data-testid="cached-score"]')[0];

        transform.mockClear();
        host.columns.set([custom(doneColumn, render)]);
        await fixture.whenStable();
        const original = button();

        transform.mockImplementationOnce((score) => {
          state.set({ score, picked: second });

          return score * 10;
        });
        state.set({ score: 2, picked: first });
        await fixture.whenStable();

        expect(button()).toBe(original);
        original.click();
        expect(second).toHaveBeenCalledExactlyOnceWith(20);
        expect(first).not.toHaveBeenCalled();
        expect(transform.mock.calls).toStrictEqual([[1], [2]]);
        expect(render).toHaveBeenCalledTimes(3);
      });
    });
  });
});

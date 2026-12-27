import { effect, untracked } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NatTableService } from './table.service';

const createService = (): NatTableService => {
  TestBed.configureTestingModule({ providers: [NatTableService] });

  return TestBed.inject(NatTableService);
};

describe('FEATURE: NatTableService releasing and committing state', () => {
  describe('GIVEN: a seeded service whose binding controls a slice', () => {
    describe('WHEN: the binding stops controlling a slice', () => {
      it('THEN: it keeps the last controlled value for that slice', () => {
        const service = createService();

        service.seedState();
        service.commitState({ ...service.state(), globalFilter: 'owned' });
        service.configure({ state: { globalFilter: 'bound' } });

        expect(service.state().globalFilter).toBe('bound');

        service.configure({ state: {} });

        expect(service.state().globalFilter).toBe('bound');
      });
    });

    describe('WHEN: a slice controlled since mount is released without a change', () => {
      it('THEN: it keeps the bound value instead of the seed', () => {
        const service = createService();

        service.configure({ initialState: { globalFilter: 'seed' }, state: { globalFilter: 'bound' } });
        service.seedState();
        service.configure({ state: {} });

        expect(service.state().globalFilter).toBe('bound');
      });
    });

    describe('WHEN: a renderer seeds without a report callback', () => {
      it('THEN: it reports the resolved seed so the first change is not swallowed', () => {
        const service = createService();

        service.configure({ initialState: { globalFilter: 'seed' } });
        service.seedState();

        expect(service.stateChanges()?.globalFilter).toBe('seed');
      });
    });

    describe('WHEN: an effect commits state', () => {
      it('THEN: it does not make the effect depend on the state it writes', () => {
        const service = createService();
        let runs = 0;

        service.seedState();
        TestBed.runInInjectionContext(() =>
          effect(() => {
            runs += 1;

            // Commit once only, so that a tracked read shows up as one extra run instead of a loop.
            if (runs === 1) {
              const next = { ...untracked(service.state), globalFilter: 'from effect' };

              service.commitState(next, next, { globalFilter: next.globalFilter });
            }
          })
        );
        TestBed.tick();
        TestBed.tick();

        expect(runs).toBe(1);
      });
    });
  });
});

import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TanStackTableCellToken, TanStackTableToken } from '@tanstack/angular-table';

import { StaticCellInjector } from './static-cell-injector';

describe('FEATURE: What a component in a cell can inject', () => {
  it('GIVEN: a cell that has no row yet, WHEN: a component asks for it, THEN: there is no provider', () => {
    const injector = new StaticCellInjector(TestBed.inject(Injector));

    for (const token of [TanStackTableCellToken, TanStackTableToken]) expect(injector.get(token, null)).toBeNull();
  });
});

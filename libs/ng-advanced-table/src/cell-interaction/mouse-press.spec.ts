import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import { mockClientRect, queryRequired } from '../test-helpers/table-dom.helper';
import { TableHost, createTableHostFixture } from '../test-helpers/table-hosts.helper';

/** Lets the browser task that a mouse press runs in end. */
const nextTask = async (): Promise<void> => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve);
  });
};

describe('FEATURE: NatGrid scroll position on a mouse press', () => {
  let fixture: ComponentFixture<TableHost>;
  let region: HTMLElement;
  let header: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    ({ fixture } = await createTableHostFixture({}));
    await fixture.whenStable();

    region = queryRequired(fixture, '[data-testid="nat-table-region"]');
    header = queryRequired(fixture, '[data-testid="nat-table-header-status"]');
    mockClientRect(region, { left: 0, width: 300 });
    mockClientRect(header, { left: 280, width: 100 });
    region.scrollLeft = 10;
  });

  describe('GIVEN: a header that the grid edge cuts off', () => {
    describe('WHEN: a mouse press focuses it', () => {
      it('THEN: it stays under the pointer, even when its content stops the event', () => {
        const content = document.createElement('span');

        content.addEventListener('mousedown', (event) => event.stopPropagation());
        header.append(content);
        content.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        header.focus();

        expect(document.activeElement).toBe(header);
        expect(region.scrollLeft).toBe(10);
      });

      it('THEN: focus moves on to its only control without a browser scroll', () => {
        const control = document.createElement('button');

        control.tabIndex = 0;
        header.replaceChildren(control);

        const focus = vi.spyOn(control, 'focus');

        header.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        header.focus();

        expect(document.activeElement).toBe(control);
        expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
        expect(region.scrollLeft).toBe(10);
      });
    });

    describe('WHEN: focus reaches it after the press is over', () => {
      it('THEN: it scrolls into view', async () => {
        header.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        await nextTask();
        header.focus();

        expect(region.scrollLeft).toBe(190);
      });
    });
  });
});

import { Directionality } from '@angular/cdk/bidi';
import { TestBed } from '@angular/core/testing';

import { GridFocusPage } from '../test-helpers/grid-focus-host.helper';

describe('FEATURE: Reading direction of the grid keyboard', () => {
  describe('GIVEN: a focused cell on a right-to-left page', () => {
    describe('WHEN: the reader presses a key that goes sideways', () => {
      it.each([
        ['ArrowLeft', 's1/amount'],
        ['ArrowRight', 's1/name'],
        ['Home', 's1/name'],
        ['End', 's1/amount']
      ])('THEN: %s goes to %s', async (key, target) => {
        const page = await GridFocusPage.open(() => TestBed.inject(Directionality).valueSignal.set('rtl'));

        page.cell(1, 'price').focus();
        await page.press(key);

        expect(page.focused()).toBe(target);
      });
    });
  });

  describe('GIVEN: a focused cell in a surface with a direction of its own', () => {
    describe('WHEN: the reader presses a key that goes sideways', () => {
      it.each([
        ['rtl', 'ltr', 'ArrowLeft', 's1/amount'],
        ['rtl', 'ltr', 'ArrowRight', 's1/name'],
        ['ltr', 'rtl', 'ArrowLeft', 's1/name'],
        ['ltr', 'rtl', 'ArrowRight', 's1/amount']
      ] as const)('THEN: in a %s surface on a %s page, %s goes to %s', async (surface, pageDirection, key, target) => {
        const page = await GridFocusPage.open((host) => {
          TestBed.inject(Directionality).valueSignal.set(pageDirection);
          host.direction.set(surface);
        });

        page.cell(1, 'price').focus();
        await page.press(key);

        expect(page.focused()).toBe(target);
      });
    });

    describe('WHEN: the surface changes its direction', () => {
      it('THEN: the keys change with it', async () => {
        const page = await GridFocusPage.open();

        await page.update((host) => host.direction.set('rtl'));
        page.cell(1, 'price').focus();
        await page.press('ArrowLeft');

        expect(page.focused()).toBe('s1/amount');
      });
    });
  });
});

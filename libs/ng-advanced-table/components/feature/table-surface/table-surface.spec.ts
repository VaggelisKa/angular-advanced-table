import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { root, setScrollMetrics } from '../../test-helpers/table-dom.helper';
import { PaginationBeforeTableHost, PaginationToolbarHost, TableHost } from '../../test-helpers/table-hosts.helper';

describe('FEATURE: NatGrid UI', () => {
  let fixture: ComponentFixture<TableHost>;
  let host: TableHost;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost, PaginationToolbarHost, PaginationBeforeTableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    fixture = TestBed.createComponent(TableHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('GIVEN: a table surface with projected controls and pagination', () => {
    describe('WHEN: the surface renders', () => {
      it('THEN: it renders projected controls inside the themed surface', () => {
        fixture.detectChanges();

        expect(root(fixture).querySelector('nat-table-surface .surface')).toBeTruthy();
        expect(root(fixture).querySelectorAll('.column-chip')).toHaveLength(4);
      });

      it('THEN: it associates companion controls with the table element', () => {
        fixture.detectChanges();

        const table = root(fixture).querySelector('nat-grid table') as HTMLTableElement;
        const columnChip = root(fixture).querySelector('.column-chip') as HTMLButtonElement;
        const pageSizeSelect = root(fixture).querySelector('nat-table-page-size select') as HTMLSelectElement;
        const pagerButton = root(fixture).querySelector('nat-table-pager .pager-button') as HTMLButtonElement;
        const scrollButton = root(fixture).querySelector('nat-table-scroll-control .scroll-button') as HTMLButtonElement;
        const scrollRange = root(fixture).querySelector('nat-table-scroll-control .scroll-range') as HTMLInputElement;

        expect(columnChip.getAttribute('aria-controls')).toBe(table.id);
        expect(columnChip.textContent.replaceAll(/\s+/g, ' ').trim()).toBe('Service Shown');
        expect(columnChip.getAttribute('aria-label')).toBe('Service, shown');
        expect(pageSizeSelect.getAttribute('aria-controls')).toBe(table.id);
        expect(pageSizeSelect.getAttribute('aria-label')).toBe('Rows per page');
        const firstOption = pageSizeSelect.querySelector('option') as HTMLOptionElement;

        expect(firstOption.value).toBe('2');
        expect(firstOption.textContent.trim()).toBe('2 rows');
        expect(firstOption.getAttribute('aria-label')).toBe('2 rows');
        expect(pagerButton.getAttribute('aria-controls')).toBe(table.id);
        expect(scrollButton.getAttribute('aria-controls')).toBe(table.id);
        expect(scrollRange.getAttribute('aria-controls')).toBe(table.id);
      });
    });

    describe('WHEN: the surface theme stylesheet is registered', () => {
      it('THEN: it declares internal --sys-nat-table-* bridges and never public --nat-table-* tokens', () => {
        fixture.detectChanges();

        const cssText = Array.from(document.styleSheets)
          .flatMap((styleSheet) => Array.from(styleSheet.cssRules))
          .map((rule) => rule.cssText)
          .join('\n');

        // Runtime twin of the property-disallowed-list rule in the library
        // stylelint config (#243): a public token DECLARED by library CSS is
        // applied directly to the element and masks consumer values inherited
        // from wrapper ancestors. Reads (`var(--nat-table-…)`) are expected
        // everywhere; declarations must use the --sys-nat-table-* bridge. As in that rule,
        // `cell-max-lines` hands `meta.cellMaxLines` to the cell.
        expect(cssText).toMatch(/--sys-nat-table-color-text:\s*var\(\s*--nat-table-color-text/);
        expect(cssText).not.toMatch(/[{;]\s*--nat-table-(?!cell-max-lines\s*:)[a-z-]+\s*:/);
      });

      it('THEN: it collapses the card padding around a projected list behind the list padding token', () => {
        fixture.detectChanges();

        // Emulated encapsulation rewrites the selector with _ngcontent attributes, so match its
        // parts.
        const listPaddingRule = Array.from(document.styleSheets)
          .flatMap((styleSheet) => Array.from(styleSheet.cssRules))
          .map((rule) => rule.cssText)
          .find((cssText) => cssText.includes('.surface') && cssText.includes(':has(') && cssText.includes('nat-list'));

        expect(listPaddingRule).toMatch(
          /padding:\s*var\(\s*--nat-table-space-card-list,\s*var\(\s*--sys-nat-table-space-card-list,\s*0/
        );
      });

      it('THEN: it turns off the surface and companion control transitions under reduced motion', () => {
        fixture.detectChanges();

        const reducedMotionCss = Array.from(document.styleSheets)
          .flatMap((styleSheet) => Array.from(styleSheet.cssRules))
          .filter(
            (rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.media.mediaText.includes('prefers-reduced-motion')
          )
          .map((rule) => rule.cssText.replaceAll(/\s+/gu, ' '))
          .join('\n');

        for (const selector of ['.surface', '.chip', '.page-size-select', '.pager-button', '.scroll-button']) {
          expect(reducedMotionCss).toMatch(new RegExp(`\\${selector}\\[[^\\]]+\\] \\{ transition: none;`, 'u'));
        }
      });
    });

    describe('WHEN: the component initializes', () => {
      it('THEN: it does not emit stateChange on initialization', async () => {
        fixture.destroy();
        const newFixture = TestBed.createComponent(TableHost);
        const newHost = newFixture.componentInstance;

        newFixture.detectChanges();
        await newFixture.whenStable();

        expect(newHost.stateChangeCalls).toBe(0);
      });
    });

    describe('WHEN: scroll control interactions occur', () => {
      it('THEN: it controls the horizontal table scroll position with buttons and the range bar', async () => {
        fixture.detectChanges();
        await fixture.whenStable();

        const tableRegion = root(fixture).querySelector('nat-grid .table-region') as HTMLElement;
        const leftButton = root(fixture).querySelector('nat-table-scroll-control .scroll-button-left') as HTMLButtonElement;
        const rightButton = root(fixture).querySelector('nat-table-scroll-control .scroll-button-right') as HTMLButtonElement;
        const range = root(fixture).querySelector('nat-table-scroll-control .scroll-range') as HTMLInputElement;
        const position = root(fixture).querySelector('nat-table-scroll-control .scroll-range-copy') as HTMLElement;

        setScrollMetrics(tableRegion, {
          clientWidth: 300,
          scrollWidth: 900
        });

        tableRegion.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();

        expect(leftButton.disabled).toBe(true);
        expect(rightButton.disabled).toBe(false);
        expect(range.max).toBe('600');
        expect(range.value).toBe('0');
        expect(position.textContent.trim()).toBe('0% scrolled');

        rightButton.click();
        fixture.detectChanges();

        expect(tableRegion.scrollLeft).toBe(240);
        expect(leftButton.disabled).toBe(false);
        expect(range.value).toBe('240');
        expect(range.getAttribute('aria-valuetext')).toBe('40% scrolled');

        range.value = '600';
        range.dispatchEvent(new Event('input'));
        fixture.detectChanges();

        expect(tableRegion.scrollLeft).toBe(600);
        expect(rightButton.disabled).toBe(true);
        expect(position.textContent.trim()).toBe('100% scrolled');
      });
    });

    describe('WHEN: column chips are clicked to hide columns', () => {
      it('THEN: it toggles column visibility and keeps the last visible column enabled', () => {
        fixture.detectChanges();

        for (const columnId of ['region', 'status', 'throughput']) {
          const chip = root(fixture).querySelector(`.column-chip[data-column-id="${columnId}"]`) as HTMLButtonElement;

          chip.click();
          fixture.detectChanges();
        }

        const lastVisibleChip = root(fixture).querySelector('.column-chip[data-column-id="name"]') as HTMLButtonElement;

        expect(lastVisibleChip.disabled).toBe(true);
        expect(root(fixture).querySelectorAll('thead th')).toHaveLength(1);
      });
    });

    describe('WHEN: page size and pager controls are interacted with', () => {
      it('THEN: it updates page size and pager state through the UI controls', () => {
        fixture.detectChanges();

        const pageSizeSelect = root(fixture).querySelector('nat-table-page-size select') as HTMLSelectElement;
        const nextButton = root(fixture).querySelector('nat-table-pager .pager-button:last-child') as HTMLButtonElement;

        pageSizeSelect.value = '3';
        pageSizeSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(host.tableState().pagination).toStrictEqual({
          pageIndex: 0,
          pageSize: 3
        });

        nextButton.click();
        fixture.detectChanges();

        expect(host.tableState().pagination).toStrictEqual({
          pageIndex: 1,
          pageSize: 3
        });
      });
    });

    describe('WHEN: a focused pager button pages to the first or last page', () => {
      it('THEN: it moves focus to the surviving pager button instead of dropping it', async () => {
        fixture.detectChanges();

        const previousButton = root(fixture).querySelector('[data-testid="nat-table-pager-previous"]') as HTMLButtonElement;
        const nextButton = root(fixture).querySelector('[data-testid="nat-table-pager-next"]') as HTMLButtonElement;
        const pageIndex = (): number | undefined => host.tableState().pagination?.pageIndex;

        nextButton.focus();
        nextButton.click();
        await fixture.whenStable();

        expect(pageIndex()).toBe(2);
        expect(nextButton.disabled).toBe(true);
        expect(document.activeElement).toBe(previousButton);

        previousButton.click();
        await fixture.whenStable();

        expect(pageIndex()).toBe(1);
        expect(document.activeElement).toBe(previousButton);

        previousButton.click();
        await fixture.whenStable();

        expect(pageIndex()).toBe(0);
        expect(previousButton.disabled).toBe(true);
        expect(document.activeElement).toBe(nextButton);
      });
    });

    describe('WHEN: a pager button is activated without holding focus', () => {
      it('THEN: it leaves focus where it was when the button becomes disabled', async () => {
        fixture.detectChanges();

        const nextButton = root(fixture).querySelector('[data-testid="nat-table-pager-next"]') as HTMLButtonElement;
        const pageSizeSelect = root(fixture).querySelector('nat-table-page-size select') as HTMLSelectElement;

        pageSizeSelect.focus();
        nextButton.click();
        await fixture.whenStable();

        expect(nextButton.disabled).toBe(true);
        expect(document.activeElement).toBe(pageSizeSelect);
      });
    });

    describe('WHEN: a focused NatTablePagination button pages to the last or first page', () => {
      it('THEN: it moves focus to the surviving pagination button', async () => {
        fixture.destroy();
        const paginationFixture = TestBed.createComponent(PaginationToolbarHost);

        await paginationFixture.whenStable();

        const previousButton = root(paginationFixture).querySelector(
          '[data-testid="nat-table-pagination-previous"]'
        ) as HTMLButtonElement;
        const nextButton = root(paginationFixture).querySelector('[data-testid="nat-table-pagination-next"]') as HTMLButtonElement;

        nextButton.click();
        await paginationFixture.whenStable();
        nextButton.focus();
        nextButton.click();
        await paginationFixture.whenStable();

        expect(nextButton.disabled).toBe(true);
        expect(document.activeElement).toBe(previousButton);

        previousButton.click();
        await paginationFixture.whenStable();
        previousButton.click();
        await paginationFixture.whenStable();

        expect(previousButton.disabled).toBe(true);
        expect(document.activeElement).toBe(nextButton);
      });
    });

    describe('WHEN: a NatTablePagination component renders', () => {
      it('THEN: it renders NatTablePagination as labelled groups with no roving toolbar', () => {
        fixture.destroy();
        const paginationFixture = TestBed.createComponent(PaginationToolbarHost);

        paginationFixture.detectChanges();

        const groups = root(paginationFixture).querySelectorAll('nat-table-pagination [role="group"]');
        const pagerGroup = root(paginationFixture).querySelector('nat-table-pagination .pager') as HTMLElement;

        // A roving tabindex would collapse the select and both pager buttons into one Tab stop, and
        // inside a consumer toolbar it would nest role="toolbar" in itself.
        expect(root(paginationFixture).querySelector('nat-table-pagination nat-table-toolbar')).toBeNull();
        expect(root(paginationFixture).querySelector('nat-table-pagination [role="toolbar"]')).toBeNull();
        expect(groups).toHaveLength(2);
        expect(pagerGroup.getAttribute('aria-label')).toBe('Table pagination');
        expect(root(paginationFixture).querySelectorAll('nat-table-pagination select.page-size-select option')).toHaveLength(3);
        expect(root(paginationFixture).querySelectorAll('nat-table-pagination .pager-button')).toHaveLength(2);

        const controls = root(paginationFixture).querySelectorAll('nat-table-pagination select, nat-table-pagination button');

        for (const control of controls) {
          expect(control.getAttribute('tabindex')).toBeNull();
        }
      });
    });
  });

  describe('GIVEN: pagination placed before the table under a controlled page size', () => {
    describe('WHEN: the page size and the page size options change together', () => {
      it('THEN: it keeps the controlled page size instead of correcting it from the stale one', async () => {
        fixture.destroy();
        const paginationFixture = TestBed.createComponent(PaginationBeforeTableHost);
        const paginationHost = paginationFixture.componentInstance;

        await paginationFixture.whenStable();
        expect(paginationHost.query().pagination?.pageSize).toBe(10);

        // 10 is not among the new options, but the new controlled size (50) is.
        paginationHost.query.update((query) => ({ ...query, pagination: { pageIndex: 0, pageSize: 50 } }));
        paginationHost.pageSizeOptions.set([25, 50, 100]);
        await paginationFixture.whenStable();

        expect(paginationHost.query().pagination?.pageSize).toBe(50);
        expect(
          (root(paginationFixture).querySelector('nat-table-pagination select.page-size-select') as HTMLSelectElement).value
        ).toBe('50');
      });
    });
  });
});

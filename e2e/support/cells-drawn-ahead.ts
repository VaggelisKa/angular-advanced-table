import type { JSHandle, Locator, Page } from '@playwright/test';

const CELLS = 'createdCells';

/** Call it before the page loads. */
export const recordCreatedCells = async (page: Page): Promise<void> =>
  page.addInitScript((name) => {
    const cells = new Set<Element>();
    const create = document.createElement.bind(document);

    Object.assign(globalThis, { [name]: cells });
    document.createElement = (...args: Parameters<typeof create>): HTMLElement => {
      const element = create(...args);

      if (element instanceof HTMLTableCellElement) cells.add(element);

      return element;
    };
  }, CELLS);

/** All cells that exist once the table has used the browser's idle time. */
export const cellsDrawnAhead = async (page: Page): Promise<JSHandle<ReadonlySet<Element>>> =>
  page.evaluateHandle(async (name) => {
    const cells = (globalThis as unknown as Record<string, Set<Element>>)[name];

    for (let count = -1; count !== cells.size; ) {
      count = cells.size;
      // Idle callbacks run in order, so what the table asked for is done after this.
      await new Promise((resolve) => void requestIdleCallback(resolve));
    }

    return new Set(cells);
  }, CELLS);

export const areAmong = async (cells: Locator, known: JSHandle<ReadonlySet<Element>>): Promise<boolean[]> =>
  cells.evaluateAll((elements, set) => elements.map((element) => set.has(element)), known);

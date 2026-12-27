import { ROW_ACTIVATE_INTERACTIVE_SELECTOR } from '../../common/interaction.const';
import { NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER, NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE } from '../cell-interaction.const';
import { getNatTableCellsWithin, getOutermostElementRoots, prepareNatTableCellControl } from './cell-control-preparation.util';

const buildButton = (): HTMLButtonElement => document.createElement('button');

/**
 * Attributes that change interactive-selector eligibility, preparation guards or managed tabindex.
 * The MutationObserver filter must match exactly, or an attribute flip bypasses preparation.
 */
const PREPARATION_RELEVANT_ATTRIBUTES = ['contenteditable', 'disabled', 'href', 'nggridcellwidget', 'role', 'tabindex'] as const;

describe('FEATURE: NatGrid cell-control preparation utilities', () => {
  describe('GIVEN: the attribute filter contract for preparation-relevant mutations', () => {
    describe('WHEN: the production filter is compared to preparation rules', () => {
      it('THEN: it watches exactly the attributes preparation depends on', () => {
        expect([...NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER]).toStrictEqual([...PREPARATION_RELEVANT_ATTRIBUTES]);
      });

      it('THEN: it watches every attribute the interactive selector reads', () => {
        const attributes = Array.from(ROW_ACTIVATE_INTERACTIVE_SELECTOR.matchAll(/\[([a-z-]+)/gu), ([, attribute]) => attribute);

        expect(attributes).not.toHaveLength(0);
        expect(NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER).toStrictEqual(expect.arrayContaining(attributes));
      });
    });
  });

  describe('GIVEN: a disabled native control', () => {
    describe('WHEN: control preparation runs', () => {
      it('THEN: it leaves the control unmanaged', () => {
        const control = buildButton();

        control.disabled = true;
        prepareNatTableCellControl(control);

        expect(control.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)).toBe(false);
      });
    });
  });

  describe('GIVEN: a control managed by Angular Aria grid-cell behavior', () => {
    describe('WHEN: control preparation runs', () => {
      it('THEN: it leaves the control unmanaged', () => {
        const control = buildButton();

        control.setAttribute('ngGridCellWidget', '');
        prepareNatTableCellControl(control);

        expect(control.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)).toBe(false);
      });
    });
  });

  describe('GIVEN: a control inside a menu attached within a cell', () => {
    describe('WHEN: control preparation runs', () => {
      it('THEN: it leaves the menu-owned control unmanaged', () => {
        const menu = document.createElement('div');
        const control = buildButton();

        menu.setAttribute('role', 'menu');
        menu.append(control);
        prepareNatTableCellControl(control);

        expect(control.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)).toBe(false);
        expect(control.tabIndex).toBe(0);
      });
    });
  });

  describe('GIVEN: an author opted a control out with a negative tabindex', () => {
    describe('WHEN: control preparation runs without an existing marker', () => {
      it('THEN: it preserves the author opt-out', () => {
        const control = buildButton();

        control.tabIndex = -1;
        prepareNatTableCellControl(control);

        expect(control.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)).toBe(false);
        expect(control.tabIndex).toBe(-1);
      });
    });
  });

  describe('GIVEN: an eligible native control', () => {
    describe('WHEN: control preparation runs for the first time', () => {
      it('THEN: it marks the control and removes it from the tab sequence', () => {
        const control = buildButton();

        prepareNatTableCellControl(control);

        expect(control.getAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)).toBe('');
        expect(control.tabIndex).toBe(-1);
      });
    });

    describe('WHEN: control preparation runs again', () => {
      it('THEN: it leaves the prepared element unchanged', () => {
        const control = buildButton();

        prepareNatTableCellControl(control);
        const preparedMarkup = control.outerHTML;

        prepareNatTableCellControl(control);

        expect(control.outerHTML).toBe(preparedMarkup);
      });
    });
  });

  describe('GIVEN: a mutation root that is itself a table cell and contains another cell', () => {
    describe('WHEN: cells are collected from the mutation root', () => {
      it('THEN: it returns both the root and nested cell', () => {
        const root = document.createElement('td');
        const nestedCell = document.createElement('td');

        root.setAttribute('natTableCellInteraction', '');
        nestedCell.setAttribute('natTableCellInteraction', '');
        root.appendChild(nestedCell);

        expect(getNatTableCellsWithin(root)).toStrictEqual([root, nestedCell]);
      });
    });
  });

  describe('GIVEN: candidate mutation roots with a nested duplicate', () => {
    describe('WHEN: outermost roots are selected', () => {
      it('THEN: it excludes the nested candidate without dropping its sibling', () => {
        const container = document.createElement('div');
        const parent = document.createElement('div');
        const child = document.createElement('button');
        const sibling = document.createElement('a');

        parent.appendChild(child);
        container.append(parent, sibling);

        const roots = getOutermostElementRoots(new Set([child, sibling, parent]));

        expect(roots).toHaveLength(2);
        expect(roots).toContain(parent);
        expect(roots).toContain(sibling);
        expect(roots).not.toContain(child);
      });
    });
  });
});

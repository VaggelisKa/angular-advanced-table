import type { StyledFields } from './static-cell-style.util';
import { styleCells } from './static-cell-style.util';

describe('FEATURE: Styles of text cells', () => {
  describe('GIVEN: a row that an error stopped before all of its cells existed', () => {
    describe('WHEN: the next update styles it', () => {
      it('THEN: it styles the cells that are there and does not fail', () => {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        const anchor = document.createComment('');
        const fields: StyledFields = new Map(
          ['first', 'second'].map((id) => [id, { style: { width: '80px' }, state: { rowActivationAttribute: null } }])
        );

        row.append(anchor);
        styleCells(anchor, fields);
        row.prepend(cell);
        styleCells(anchor, fields);

        expect(cell.style.width).toBe('80px');
        expect(row.children).toHaveLength(1);
      });
    });
  });
});

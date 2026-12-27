import { Component, input } from '@angular/core';

@Component({
  selector: 'app-custom-cells-field-label',
  template: `
    <span aria-hidden="true" class="field-label-dot"></span>
    {{ text() }}
  `,
  styleUrl: './custom-cells-field-label.css'
})
export class CustomCellsFieldLabel {
  public readonly text = input.required<string>();
}

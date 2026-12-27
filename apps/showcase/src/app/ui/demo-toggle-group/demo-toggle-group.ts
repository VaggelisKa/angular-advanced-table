import { Component, input, output } from '@angular/core';

import type { DemoToggleOption } from './demo-toggle-group.type';

@Component({
  selector: 'app-demo-toggle-group',
  imports: [],
  templateUrl: './demo-toggle-group.html',
  styleUrl: './demo-toggle-group.css'
})
export class DemoToggleGroup<TValue extends string = string> {
  public readonly options = input.required<readonly DemoToggleOption<TValue>[]>();
  public readonly value = input.required<TValue>();
  public readonly accessibleName = input.required<string>();

  public readonly valueChange = output<TValue>();
}

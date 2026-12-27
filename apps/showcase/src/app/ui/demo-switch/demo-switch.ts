import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-demo-switch',
  imports: [],
  templateUrl: './demo-switch.html',
  styleUrl: './demo-switch.css'
})
export class DemoSwitch {
  public readonly label = input.required<string>();
  public readonly checked = input.required<boolean>();
  public readonly testId = input<string>();

  public readonly checkedChange = output<boolean>();

  protected onToggle(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
      this.checkedChange.emit(target.checked);
    }
  }
}

import { Component, booleanAttribute, input } from '@angular/core';

/**
 * Deliberately lighter than the page-level `.card`, because docs examples already draw a card
 * around every preview. Set `flush` when the projected content paints its own edges.
 */
@Component({
  selector: 'app-demo-section',
  imports: [],
  templateUrl: './demo-section.html',
  styleUrl: './demo-section.css'
})
export class DemoSection {
  public readonly heading = input<string>();
  public readonly flush = input(false, { transform: booleanAttribute });
  public readonly testId = input<string>();
}

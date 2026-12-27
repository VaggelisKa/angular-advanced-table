import { Component, booleanAttribute, input } from '@angular/core';

import type { DemoFact } from './demo-facts.type';

/** Set `live` when the values change in response to a user action elsewhere on the page. */
@Component({
  selector: 'app-demo-facts',
  imports: [],
  templateUrl: './demo-facts.html',
  styleUrl: './demo-facts.css'
})
export class DemoFacts {
  public readonly facts = input.required<readonly DemoFact[]>();
  public readonly live = input(false, { transform: booleanAttribute });
}

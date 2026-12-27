import { Directive } from '@angular/core';

/** The layout queries for this marker, so that a demo without an aside keeps a single full-width column. */
@Directive({
  selector: '[demoAside]'
})
export class DemoAside {}

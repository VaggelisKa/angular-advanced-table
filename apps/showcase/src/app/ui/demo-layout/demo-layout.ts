import { Component, contentChild } from '@angular/core';

import { DemoAside } from './demo-aside';

@Component({
  selector: 'app-demo-layout',
  imports: [],
  templateUrl: './demo-layout.html',
  styleUrl: './demo-layout.css'
})
export class DemoLayout {
  protected readonly aside = contentChild(DemoAside);
}

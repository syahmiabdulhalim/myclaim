import { Component, input } from '@angular/core';

/** The GaMaWorks shield and leaf, redrawn from the logo as one line weight so it holds at 24px and on the green bar. */
@Component({
  selector: 'app-logo-mark',
  standalone: true,
  host: { class: 'logo-mark', 'aria-hidden': 'true' },
  template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
    <path d="M16 3.5c-3 2-6.4 3.1-10 3.4v8.6c0 6.6 4.1 11.3 10 13 5.9-1.7 10-6.4 10-13V6.9c-3.6-.3-7-1.4-10-3.4z" />
    <path d="M11.6 21.6c-1.5-5.6 2.4-10.6 9.4-10.6.5 6.6-3.6 10.9-9.4 10.6z" />
    <path d="M10.8 23.4c1.6-4.4 4-7.3 6.8-9.4" />
  </svg>`
})
export class LogoMarkComponent {
  size = input(28);
}

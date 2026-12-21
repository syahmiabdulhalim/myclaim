import { Component, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

/**
 * An icon-only action. `label` is required: it is the accessible name and the tooltip shown on hover and
 * keyboard focus, so an icon never stands alone. Use on <button> or <a>.
 */
@Component({
  selector: 'button[appIconBtn], a[appIconBtn]',
  standalone: true,
  imports: [IconComponent],
  host: { class: 'icon-btn', '[attr.aria-label]': 'label()', '[attr.data-tip]': 'label()' },
  template: `<app-icon [name]="appIconBtn()" />`
})
export class IconButtonComponent {
  appIconBtn = input.required<IconName>();
  label = input.required<string>();
}

import { Component, input, output } from '@angular/core';

/**
 * What a table body shows before it has rows to show: grey skeleton rows while loading, or the load error
 * with a retry. Placed inside <tbody>; `display: contents` lets its rows sit in the table as if written there.
 */
@Component({
  selector: 'app-table-state',
  standalone: true,
  host: { style: 'display: contents' },
  template: `
    @if (error()) {
      <tr>
        <td [attr.colspan]="cols()" class="empty">
          <span role="alert">Could not load {{ what() }}. Check your connection</span>
          <button type="button" (click)="retry.emit()" class="btn btn-sm ml-3">Try again</button>
        </td>
      </tr>
    } @else {
      <tr class="sr-only"><td role="status">Loading {{ what() }}…</td></tr>
      @for (r of rows; track r) {
        <tr class="skeleton-row" aria-hidden="true">
          @for (c of colList(); track c) { <td><span class="skeleton" [style.width.%]="widths[(r + c) % widths.length]"></span></td> }
        </tr>
      }
    }`
})
export class TableStateComponent {
  cols = input.required<number>();
  what = input('rows');
  error = input(false);
  retry = output<void>();
  readonly rows = [0, 1, 2, 3, 4];
  readonly widths = [70, 45, 85, 55, 65];
  colList() { return Array.from({ length: this.cols() }, (_, i) => i); }
}

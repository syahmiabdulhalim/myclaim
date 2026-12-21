import { Component, computed, input, output } from '@angular/core';

/** "26–50 of 75" with Previous and Next, under a paged table. Hidden when everything fits on one page. */
@Component({
  selector: 'app-pager',
  standalone: true,
  template: `
    @if (total() > size()) {
      <nav class="flex items-center justify-end gap-3" [attr.aria-label]="label()">
        <span class="meta" role="status">{{ from() }}–{{ to() }} of {{ total() }}</span>
        <button type="button" class="btn btn-sm" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">Previous</button>
        <button type="button" class="btn btn-sm" [disabled]="to() >= total()" (click)="pageChange.emit(page() + 1)">Next</button>
      </nav>
    }`
})
export class PagerComponent {
  page = input.required<number>();
  size = input.required<number>();
  total = input.required<number>();
  shown = input.required<number>();
  label = input('Pages');
  pageChange = output<number>();
  from = computed(() => this.page() * this.size() + 1);
  to = computed(() => this.page() * this.size() + this.shown());
}

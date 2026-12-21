import { Component } from '@angular/core';

/**
 * The raised card every data table sits in. Put the <table class="table"> inside; anything marked
 * `toolbar` goes in a strip above it (search, filters, counts).
 */
@Component({
  selector: 'app-table-card',
  standalone: true,
  host: { class: 'table-card' },
  template: `<ng-content select="[toolbar]" /><div class="table-scroll"><ng-content /></div>`
})
export class TableCardComponent {}

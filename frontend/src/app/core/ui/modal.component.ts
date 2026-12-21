import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { IconButtonComponent } from './icon-button.component';

let next = 0;

/**
 * A pop-up on the native <dialog>: showModal() gives the backdrop, keeps focus inside, and closes on Esc.
 * Open it by setting [open]; (closed) fires however it closes (Esc, the close button, a click on the backdrop).
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconButtonComponent],
  template: `
    <dialog #dialog class="modal" [attr.aria-labelledby]="headingId" (close)="closed.emit()" (click)="onClick($event)">
      <div class="modal-body">
        <div class="modal-head">
          <h2 [id]="headingId" class="section-title">{{ heading() }}</h2>
          <button type="button" appIconBtn="close" label="Close" (click)="dialog.close()"></button>
        </div>
        <ng-content />
      </div>
    </dialog>
  `
})
export class ModalComponent {
  readonly open = input(false);
  readonly heading = input.required<string>();
  readonly closed = output<void>();
  readonly headingId = `modal-${++next}`;
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const d = this.dialog().nativeElement;
      if (this.open() && !d.open) d.showModal();
      else if (!this.open() && d.open) d.close();
    });
  }

  /** The dialog itself is only hit outside .modal-body, that is on the backdrop. */
  onClick(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}

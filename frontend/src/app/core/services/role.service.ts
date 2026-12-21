import { Injectable, inject, computed } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private auth = inject(AuthService);

  /** The signed-in username; empty when signed out (never a stand-in account). */
  currentUserId = computed(() => this.auth.username());
}

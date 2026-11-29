import { Injectable, inject, computed } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private auth = inject(AuthService);

  currentRole = computed(() => this.auth.role() ?? 'CLAIMANT');
  currentUserId = computed(() => this.auth.username() || 'claimant-01');
}
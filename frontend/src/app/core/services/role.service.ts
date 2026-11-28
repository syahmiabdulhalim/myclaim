import { Injectable, signal } from '@angular/core';
import { UserRole } from '../models/claim.model';

@Injectable({ providedIn: 'root' })
export class RoleService {
  currentRole = signal<UserRole>('CLAIMANT');
  currentUserId = signal<string>('claimant-01');

  switchRole(role: UserRole) {
    this.currentRole.set(role);
    const defaultIds: Record<UserRole, string> = {
      CLAIMANT: 'claimant-01',
      STAFF: 'officer-my-01',
      MANAGER: 'manager-apac-01'
    };
    this.currentUserId.set(defaultIds[role]);
  }
}
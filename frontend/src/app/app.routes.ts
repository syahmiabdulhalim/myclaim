import { Routes } from '@angular/router';
import { LoginComponent } from './features/login/login.component';
import { ClaimantComponent } from './features/claimant/claimant.component';
import { StaffComponent } from './features/staff/staff.component';
import { ManagerComponent } from './features/manager/manager.component';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'claimant', component: ClaimantComponent, canActivate: [roleGuard(['CLAIMANT'])] },
  { path: 'staff', component: StaffComponent, canActivate: [roleGuard(['STAFF', 'MANAGER'])] },
  { path: 'manager', component: ManagerComponent, canActivate: [roleGuard(['MANAGER'])] },
  { path: '', redirectTo: 'login', pathMatch: 'full' }
];
import { Routes } from '@angular/router';
import { ClaimantComponent } from './features/claimant/claimant.component';
import { StaffComponent } from './features/staff/staff.component';
import { ManagerComponent } from './features/manager/manager.component';

export const routes: Routes = [
  { path: '', redirectTo: 'claimant', pathMatch: 'full' },
  { path: 'claimant', component: ClaimantComponent },
  { path: 'staff', component: StaffComponent },
  { path: 'manager', component: ManagerComponent }
];
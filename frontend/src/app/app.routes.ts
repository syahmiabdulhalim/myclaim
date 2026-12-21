import { Routes } from '@angular/router';
import { AboutComponent } from './features/about/about.component';
import { ClaimFileComponent } from './features/claim-file/claim-file.component';
import { StatusComponent } from './features/status/status.component';
import { UsersComponent } from './features/users/users.component';
import { LoginComponent } from './features/login/login.component';
import { PasswordComponent } from './features/password/password.component';
import { ClaimantComponent } from './features/claimant/claimant.component';
import { StaffComponent } from './features/staff/staff.component';
import { ManagerComponent } from './features/manager/manager.component';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: PasswordComponent },
  { path: 'reset-password', component: PasswordComponent },
  { path: 'claimant', component: ClaimantComponent, canActivate: [roleGuard(['CLAIMANT'])] },
  { path: 'staff', component: StaffComponent, canActivate: [roleGuard(['STAFF', 'MANAGER'])] },
  { path: 'manager', component: ManagerComponent, canActivate: [roleGuard(['MANAGER'])] },
  { path: 'status', component: StatusComponent },
  { path: 'manager/users', component: UsersComponent, canActivate: [roleGuard(['MANAGER'])] },
  { path: 'claims/:id', component: ClaimFileComponent, canActivate: [roleGuard(['CLAIMANT', 'STAFF', 'MANAGER'])] },
  { path: '', component: AboutComponent, pathMatch: 'full' }
];
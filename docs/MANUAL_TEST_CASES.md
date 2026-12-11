# Manual Test Cases (Phase 2)

| ID | Test Case | Steps | Expected Result |
| --- | --- | --- | --- |
| TC-01 | Unauthenticated Redirect | Open `http://localhost:5173/` while signed out | Redirects to `/login`. |
| TC-02 | Invalid Login | Submit unknown email or wrong password on `/login` | Displays `Invalid email or password.` without revealing which field failed. |
| TC-03 | Valid Login & Dashboard | Sign in with seeded admin account | Redirects to Management Dashboard; shows real user/role counts and honest `module_pending` states. |
| TC-04 | Permission-Filtered Nav | Sign in as `CARE_WORKER` | Only permitted modules appear in Sidebar; navigating to `/admin/users` shows Access Denied. |
| TC-05 | Session Refresh & Logout | Reload page while signed in, then click `Sign Out` | Reload restores session via `/api/auth/refresh`; Sign Out revokes cookie and returns to `/login`. |
| TC-06 | Responsive Viewports | Inspect `/login`, `/`, `/admin/users`, `/admin/roles` at `1440px`, `1024px`, `768px`, `390px`, `320px` | Zero horizontal overflow, mobile drawer works, cards/forms/tables adapt cleanly. |

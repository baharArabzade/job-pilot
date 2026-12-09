import { Navigate, Route, Routes } from 'react-router'
import { NavItem } from './shared/components/nav-item/nav-item.tsx'
import { JobsRoutes } from './features/jobs/jobs-routes.tsx'
import { ProfilePage } from './features/profile/profile-page.tsx'

/**
 * The shell: the side nav and one route per area. Each area owns its own state and screens.
 *   /jobs/*   features/jobs      the Jobs list, /jobs/new, /jobs/:jobId
 *   /profile  features/profile   Target Roles and CVs
 * (When this is deployed, the host must send every path to index.html, or a refresh on
 * /profile would be a 404. CloudFront needs that rule.)
 */
export function App() {
  return (
    <div className="desk">
      <nav className="side" aria-label="Sections">
        <div className="brand">job-pilot</div>
        <NavItem to="/jobs">Jobs</NavItem>
        <NavItem to="/profile">Profile</NavItem>
        <NavItem>Tracker</NavItem>
      </nav>
      <Routes>
        <Route path="/" element={<Navigate to="/jobs" replace />} />
        <Route path="/jobs/*" element={<JobsRoutes />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/jobs" replace />} />
      </Routes>
    </div>
  )
}

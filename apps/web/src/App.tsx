import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import MeetingsPage from './pages/MeetingsPage';
import MeetingDetailPage from './pages/MeetingDetailPage';
import RequireAuth from './components/RequireAuth';
import RequireAdmin from './components/RequireAdmin';

const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const SharedMeetingPage = lazy(() => import('./pages/SharedMeetingPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/UsersPage'));
const AdminAuditLogPage = lazy(() => import('./pages/admin/AuditLogPage'));
const AdminFeatureFlagsPage = lazy(() => import('./pages/admin/FeatureFlagsPage'));

function LazyFallback(): JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center" style={{ background: 'var(--main-bg)' }}>
      <div className="flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
        <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.2" />
          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="text-sm">불러오는 중...</span>
      </div>
    </div>
  );
}

function App(): JSX.Element {
  return (
    <ErrorBoundary>
    <Suspense fallback={<LazyFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />

        {/* Public shared meeting — no auth required */}
        <Route path="/shared/:token" element={<SharedMeetingPage />} />

        {/* Authenticated routes */}
        <Route
          path="/meetings"
          element={
            <RequireAuth>
              <MeetingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/meetings/:id"
          element={
            <RequireAuth>
              <MeetingDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <SettingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/search"
          element={
            <RequireAuth>
              <SearchPage />
            </RequireAuth>
          }
        />

        {/* Admin routes */}
        <Route
          path="/admin/users"
          element={
            <RequireAdmin>
              <AdminUsersPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <RequireAdmin>
              <AdminAuditLogPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/feature-flags"
          element={
            <RequireAdmin>
              <AdminFeatureFlagsPage />
            </RequireAdmin>
          }
        />
        <Route path="/admin" element={<Navigate to="/admin/users" replace />} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}

export default App;

import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import MeetingsPage from './pages/MeetingsPage';
import MeetingDetailPage from './pages/MeetingDetailPage';
import RequireAuth from './components/RequireAuth';

// FIXME(S3): convert to lazy() when bundle grows
function App(): JSX.Element {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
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
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;

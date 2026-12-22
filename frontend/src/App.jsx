import { useAuth } from './context/AuthContext';
import { shareTokenFromPath } from './domain/share';
import LoginPage from './pages/LoginPage';
import SharedProjectPage from './pages/SharedProjectPage';
import Workspace from './pages/Workspace';

export default function App() {
  const { user } = useAuth();
  // v2 — /s/:token is public: render the read-only snapshot before asking anyone to sign in.
  const shareToken = shareTokenFromPath(window.location.pathname);
  if (shareToken) return <SharedProjectPage token={shareToken} />;
  return user ? <Workspace /> : <LoginPage />;
}

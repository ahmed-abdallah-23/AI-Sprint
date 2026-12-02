import { Container } from 'react-bootstrap';
import { Navigate, Outlet, useLocation, useMatch } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AiAssistant from './AiAssistant';
import Navbar from './Navbar';

// أي صفحة جواها محمية: لو مفيش تسجيل دخول -> /login
export default function AppLayout() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const board = useMatch('/app/projects/:projectId');

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <div className="app-shell">
      <Navbar />
      <Container as="main" className="page py-4">
        <Outlet />
      </Container>
      <AiAssistant projectId={board?.params.projectId} />
    </div>
  );
}

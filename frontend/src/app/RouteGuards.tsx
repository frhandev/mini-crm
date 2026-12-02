import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from '@/features/auth/useAuth';

import { routePaths } from './route-paths';

export function RequireSession() {
  const { isAuthenticated } = useAuth();

  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to={routePaths.login}
        replace
        state={{
          returnTo: location.pathname + location.search + location.hash,
        }}
      />
    );
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { isAuthenticated, isAdmin } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to={routePaths.login} replace />;
  }

  if (!isAdmin) {
    return <Navigate to={routePaths.forbidden} replace />;
  }

  return <Outlet />;
}

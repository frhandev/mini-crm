import { Navigate, Outlet, useLocation } from 'react-router';

import { routePaths } from './route-paths';

type RequireSessionProps = {
  signedIn: boolean;
};

export function RequireSession({ signedIn }: RequireSessionProps) {
  const location = useLocation();

  if (!signedIn) {
    return (
      <Navigate
        to={routePaths.login}
        replace
        state={{
          returnTo: location.pathname + location.search,
        }}
      />
    );
  }

  return <Outlet />;
}

type RequireAdminProps = {
  isAdmin: boolean;
};

export function RequireAdmin({ isAdmin }: RequireAdminProps) {
  if (!isAdmin) {
    return <Navigate to={routePaths.forbidden} replace />;
  }

  return <Outlet />;
}

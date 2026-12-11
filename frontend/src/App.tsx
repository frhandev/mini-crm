import { BrowserRouter } from 'react-router';

import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AuthProvider } from '@/features/auth/AuthProvider';

import Preview from '@/preview/Preview';
import { RouteTitle } from '@/app/RouteTitle';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <RouteTitle />
          <Preview />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

import { BrowserRouter } from 'react-router';

import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AuthProvider } from '@/features/auth/AuthProvider';

import Preview from '@/preview/Preview';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Preview />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

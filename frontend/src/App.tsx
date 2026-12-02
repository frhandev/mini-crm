import { BrowserRouter } from 'react-router';

import { AuthProvider } from '@/features/auth/AuthProvider';

import Preview from '@/preview/Preview';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Preview />
      </AuthProvider>
    </BrowserRouter>
  );
}

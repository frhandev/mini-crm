import { useEffect, useState } from 'react';

import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';

import { pageNames, type Go, type Page } from '@/app/navigation';

import {
  getMatchedPage,
  getPagePath,
  getSafeReturnPath,
  pageRoutes,
  routePaths,
} from '@/app/route-paths';

import { isAdminPage } from '@/app/access-policy';

import { RequireAdmin, RequireSession } from '@/app/RouteGuards';

import { Shell } from '@/layouts/AppShell';

import { Modal } from '@/components/shared/Modal';
import { Button } from '@/components/ui/button';

import { Login } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';
import { isMockMode } from '@/features/auth/auth-mode';

import { PreviewScreen } from './PreviewScreen';
import { PreviewNotice } from './PreviewNotice';

import { customers, quotes } from './fixtures';

import { getAvailableScenarios, scenarioLabels } from './scenarios';

import type { Scenario } from './types';

type PreviewScenarioState = {
  key: string;
  value: Scenario;
};

function getPreviewRecordId(page: Page): string | undefined {
  switch (page) {
    case 'customer':
    case 'editCustomer':
      return customers[0]?.id;

    case 'quote':
      return quotes[0]?.id;

    case 'editQuote':
      return quotes.find((quote) => quote.status === 'Draft' && quote.items.length > 0)?.id;

    default:
      return undefined;
  }
}

export default function Preview() {
  const location = useLocation();
  const navigate = useNavigate();

  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  const page = getMatchedPage(location.pathname);

  const returnState = location.state as {
    returnTo?: unknown;
  } | null;

  const [review, setReview] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const [previewScenario, setPreviewScenario] = useState<PreviewScenarioState>({
    key: location.key,
    value: 'normal',
  });

  const scenario: Scenario =
    previewScenario.key === location.key ? previewScenario.value : 'normal';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  function setScenario(value: Scenario) {
    setPreviewScenario({
      key: location.key,
      value,
    });
  }

  const go: Go = (nextPage, id) => {
    if (nextPage === 'login') {
      if (loggingOut) return;

      setLoggingOut(true);
      setLogoutError('');

      void logout()
        .then(() => {
          setReview(false);
          void navigate(routePaths.login, {
            replace: true,
          });
        })
        .catch(() => {
          setLogoutError('Çıkış yapılamadı. Tekrar deneyin.');
        })
        .finally(() => setLoggingOut(false));

      return;
    }

    void navigate(getPagePath(nextPage, id));
  };

  function handlePreviewPage(nextPage: Page) {
    go(nextPage, getPreviewRecordId(nextPage));
  }

  function renderScreen(routePage: Page) {
    if (!user) {
      return null;
    }

    if (!isMockMode && ['users', 'settings', 'activity'].includes(routePage)) {
      return <p role="status">Bu modülün sunucu entegrasyonu henüz tamamlanmadı.</p>;
    }

    return (
      <PreviewScreen
        page={routePage}
        member={user}
        go={go}
        scenario={scenario}
        onRetry={() => setScenario('normal')}
      />
    );
  }

  const workspaceRoutes = pageRoutes.filter(
    (route) => route.page !== 'login' && !isAdminPage(route.page),
  );

  const administrationRoutes = pageRoutes.filter((route) => isAdminPage(route.page));

  const availablePreviewPages = pageRoutes.filter(
    (route) =>
      (isAuthenticated || route.page === 'login') &&
      (isAdmin || !isAdminPage(route.page) || route.page === page),
  );

  const reviewPanel = isMockMode && review && (
    <Modal title="Tasarım önizlemesi" close={() => setReview(false)}>
      <p>Örnek verilerle ekranları ve durumları inceleyin.</p>

      <div className="field">
        <b>Oturum rolü</b>

        <p>{user ? (user.admin ? 'Yönetici' : 'Satış çalışanı') : 'Oturum açılmadı'}</p>

        <small>Farklı bir rolü incelemek için çıkış yapıp ilgili örnek hesapla giriş yapın.</small>
      </div>

      <label className="field">
        Ekran
        <select
          value={page}
          disabled={!isAuthenticated}
          onChange={(event) => handlePreviewPage(event.target.value as Page)}
        >
          {availablePreviewPages.map(({ page: itemPage }) => (
            <option key={itemPage} value={itemPage}>
              {pageNames[itemPage]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Görünüm
        <select value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>
          {getAvailableScenarios(page).map((item) => (
            <option key={item} value={item}>
              {scenarioLabels[item]}
            </option>
          ))}
        </select>
      </label>

      <Button onClick={() => setReview(false)}>Önizlemeyi göster</Button>
    </Modal>
  );

  return (
    <>
      {logoutError && <p role="alert">{logoutError}</p>}

      <Routes>
        <Route path="/" element={<Navigate to={routePaths.dashboard} replace />} />

        <Route
          path={routePaths.login}
          element={
            isAuthenticated ? (
              <Navigate to={getSafeReturnPath(returnState?.returnTo)} replace />
            ) : (
              <>
                <Login key={`${location.key}-${scenario}`} scenario={scenario} />

                {isMockMode && (
                  <Button
                    className="login-preview"
                    variant="outline"
                    onClick={() => setReview(true)}
                  >
                    Tasarım önizlemesi
                  </Button>
                )}
              </>
            )
          }
        />

        <Route element={<RequireSession />}>
          <Route
            element={
              user ? (
                <Shell page={page} member={user} go={go} review={() => setReview(true)}>
                  <div className="stack" key={[location.key, scenario, user.id].join('-')}>
                    {!isMockMode && (
                      <p role="status">
                        Müşteri ve teklif modülleri şu anda örnek veriler kullanmaktadır.
                      </p>
                    )}

                    {scenario === 'success' && <PreviewNotice />}

                    <Outlet />
                  </div>
                </Shell>
              ) : null
            }
          >
            {workspaceRoutes.map((route) => (
              <Route key={route.page} path={route.path} element={renderScreen(route.page)} />
            ))}

            <Route element={<RequireAdmin />}>
              {administrationRoutes.map((route) => (
                <Route key={route.page} path={route.path} element={renderScreen(route.page)} />
              ))}
            </Route>

            <Route path="*" element={renderScreen('missing')} />
          </Route>
        </Route>
      </Routes>

      {reviewPanel}
    </>
  );
}

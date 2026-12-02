import { useEffect, useState } from 'react';

import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';

import { pageNames, type Go, type Page } from '@/app/navigation';

import {
  getMatchedPage,
  getPagePath,
  getSafeReturnPath,
  isAdminPage,
  pageRoutes,
  routePaths,
} from '@/app/route-paths';

import { RequireAdmin, RequireSession } from '@/app/RouteGuards';

import { Shell } from '@/layouts/AppShell';

import { Modal } from '@/components/shared/Modal';

import { Button } from '@/components/ui/button';

import { Login } from '@/features/auth/LoginPage';

import { PreviewScreen } from './PreviewScreen';

import { PreviewNotice } from './PreviewNotice';

import { customers, quotes, members } from './fixtures';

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

  const page = getMatchedPage(location.pathname);

  const [signedIn, setSignedIn] = useState(false);

  const [admin, setAdmin] = useState(true);

  const [review, setReview] = useState(false);

  const [previewScenario, setPreviewScenario] = useState<PreviewScenarioState>({
    key: location.key,
    value: 'normal',
  });

  const member = members[admin ? 0 : 1];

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
      setSignedIn(false);
      setReview(false);

      void navigate(routePaths.login, {
        replace: true,
      });

      return;
    }

    void navigate(getPagePath(nextPage, id));
  };

  const handlePreviewLogin: Go = (nextPage) => {
    if (nextPage !== 'dashboard') {
      return;
    }

    const state = location.state as {
      returnTo?: unknown;
    } | null;

    setSignedIn(true);
    setReview(false);

    void navigate(getSafeReturnPath(state?.returnTo), { replace: true });
  };

  function handlePreviewPage(nextPage: Page) {
    go(nextPage, getPreviewRecordId(nextPage));
  }

  function renderScreen(routePage: Page) {
    return (
      <PreviewScreen
        page={routePage}
        member={member}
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
      (signedIn || route.page === 'login') &&
      (admin || !isAdminPage(route.page) || route.page === page),
  );

  const reviewPanel = review && (
    <Modal title="Tasarım önizlemesi" close={() => setReview(false)}>
      <p>Örnek verilerle ekranları, rolleri ve durumları inceleyin.</p>

      <label className="field">
        Önizleme rolü
        <select
          value={admin ? 'admin' : 'sales'}
          onChange={(event) => setAdmin(event.target.value === 'admin')}
        >
          <option value="admin">Yönetici</option>

          <option value="sales">Satış çalışanı</option>
        </select>
      </label>

      <label className="field">
        Ekran
        <select
          value={page}
          disabled={!signedIn}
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
      <Routes>
        <Route path="/" element={<Navigate to={routePaths.dashboard} replace />} />

        <Route
          path={routePaths.login}
          element={
            signedIn ? (
              <Navigate to={routePaths.dashboard} replace />
            ) : (
              <>
                <Login go={handlePreviewLogin} scenario={scenario} />

                <Button className="login-preview" variant="outline" onClick={() => setReview(true)}>
                  Tasarım önizlemesi
                </Button>
              </>
            )
          }
        />

        <Route element={<RequireSession signedIn={signedIn} />}>
          <Route
            element={
              <Shell page={page} member={member} go={go} review={() => setReview(true)}>
                <div className="stack" key={[location.key, scenario, member.id].join('-')}>
                  {scenario === 'success' && <PreviewNotice />}

                  <Outlet />
                </div>
              </Shell>
            }
          >
            {workspaceRoutes.map((route) => (
              <Route key={route.page} path={route.path} element={renderScreen(route.page)} />
            ))}

            <Route element={<RequireAdmin isAdmin={member.admin} />}>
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

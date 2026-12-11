import { lazy, Suspense } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router';

import { pageNames, type Go, type Page } from '@/app/navigation';
import { getPagePath, routePaths } from '@/app/route-paths';

import type { Member } from '@/types/user';

import { Header } from '@/components/shared/Header';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { LoadingState } from '@/components/shared/ReadFeedback';
import { getReadFeedback } from '@/lib/read-request';
import { SystemPage } from '@/features/system/SystemPage';

import { useCustomerDirectory } from '@/features/customers/useCustomerDirectory';
import { useCustomerDetails } from '@/features/customers/useCustomerDetails';
import { useQuotationDetails } from '@/features/quotations/useQuotationDetails';
import { useQuotationDirectory } from '@/features/quotations/useQuotationDirectory';

import { activities } from './fixtures';

import type { Scenario } from './types';

// Define lazy components once, outside render, so module and component identities remain stable.
const Dashboard = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({ default: module.Dashboard })),
);
const CustomersPage = lazy(() =>
  import('@/features/customers/CustomersPage').then((module) => ({
    default: module.CustomersPage,
  })),
);
const CustomerDetail = lazy(() =>
  import('@/features/customers/CustomerDetailsPage').then((module) => ({
    default: module.CustomerDetail,
  })),
);
const CustomerForm = lazy(() =>
  import('@/features/customers/CustomerFormPage').then((module) => ({
    default: module.CustomerForm,
  })),
);
const QuotationsPage = lazy(() =>
  import('@/features/quotations/QuotationsPage').then((module) => ({
    default: module.QuotationsPage,
  })),
);
const QuotationDetailsPage = lazy(() =>
  import('@/features/quotations/QuotationDetailsPage').then((module) => ({
    default: module.QuotationDetailsPage,
  })),
);
const QuotationBuilderPage = lazy(() =>
  import('@/features/quotations/QuotationBuilderPage').then((module) => ({
    default: module.QuotationBuilderPage,
  })),
);
const UserList = lazy(() =>
  import('@/features/users/UsersPage').then((module) => ({ default: module.UserList })),
);
const Profile = lazy(() =>
  import('@/features/profile/ProfilePage').then((module) => ({ default: module.Profile })),
);
const Settings = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({ default: module.Settings })),
);
const History = lazy(() =>
  import('@/features/activity/ActivityPage').then((module) => ({ default: module.History })),
);

type PreviewScreenProps = {
  page: Page;
  member: Member;
  go: Go;
  scenario: Scenario;
  onRetry: () => void;
};

export function PreviewScreen(props: PreviewScreenProps) {
  return (
    <ErrorBoundary onRetry={props.onRetry}>
      <Suspense
        fallback={
          <>
            <Header title={pageNames[props.page]} description="Ekran yükleniyor…" />
            <LoadingState label="Ekran yükleniyor" />
          </>
        }
      >
        <ScreenContent {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}

function ScreenContent({ page, member, go, scenario, onRetry }: PreviewScreenProps) {
  const { id } = useParams<{ id: string }>();

  const [searchParams] = useSearchParams();

  const renderError = import.meta.env.DEV && scenario === 'renderError';
  const normalRead = scenario !== 'loading' && scenario !== 'error' && !renderError;
  const emptyDashboard = page === 'dashboard' && scenario === 'empty';
  const needsDirectory = ['dashboard', 'quotes', 'quote', 'newQuote', 'editQuote'].includes(page);
  const needsDetails = page === 'customer' || page === 'editCustomer';

  const { state, retry } = useCustomerDirectory(
    member,
    needsDirectory && normalRead && !emptyDashboard,
  );

  const details = useCustomerDetails(member, id, needsDetails && normalRead);

  const quotation = useQuotationDetails(
    member,
    id,
    normalRead && (page === 'quote' || page === 'editQuote'),
  );

  const historyCustomerId =
    page === 'customer' && details.state.status === 'success'
      ? details.state.customer.id
      : undefined;

  const quotationDirectory = useQuotationDirectory(
    member,
    normalRead && ((page === 'dashboard' && !emptyDashboard) || !!historyCustomerId),
    historyCustomerId,
  );

  const selectedCustomerId = searchParams.get('customerId') || undefined;

  const feedback = getReadFeedback([
    { status: state.status, retry },
    { status: details.state.status, retry: details.retry },
    { status: quotation.state.status, retry: quotation.retry },
    { status: quotationDirectory.state.status, retry: quotationDirectory.retry },
  ]);

  // Deliberate render failure is available only in development, for manual testing.
  if (renderError) throw new Error('Development-only render failure');

  if (scenario === 'error') {
    return <SystemPage page="error" go={go} retry={onRetry} />;
  }

  if (feedback.status === 'error') {
    return <SystemPage page="error" go={go} retry={feedback.retry} />;
  }

  if (scenario === 'loading' || feedback.status === 'loading') {
    return (
      <>
        <Header title={pageNames[page]} description="Kayıtlar yükleniyor…" />
        <LoadingState />
      </>
    );
  }

  const customers = state.status === 'success' ? state.customers : [];
  const quotes =
    quotationDirectory.state.status === 'success' ? quotationDirectory.state.quotations : [];

  switch (page) {
    case 'dashboard':
      return <Dashboard go={go} customers={customers} quotes={quotes} empty={emptyDashboard} />;

    case 'customers':
      return <CustomersPage go={go} empty={scenario === 'empty'} />;

    case 'customer':
    case 'editCustomer': {
      if (details.state.status !== 'success') {
        return <Navigate to={routePaths.missing} replace />;
      }

      const customer = details.state.customer;

      return page === 'customer' ? (
        <CustomerDetail customer={customer} admin={member.admin} go={go} quotes={quotes} />
      ) : (
        <CustomerForm customer={customer} go={go} scenario={scenario} />
      );
    }

    case 'newCustomer':
      return <CustomerForm go={go} scenario={scenario} />;

    case 'quotes':
      return (
        <QuotationsPage
          customers={scenario === 'empty' ? [] : customers}
          empty={scenario === 'empty'}
          go={go}
        />
      );

    case 'quote':
    case 'editQuote': {
      if (quotation.state.status !== 'success') {
        return <Navigate to={routePaths.missing} replace />;
      }

      const quote = quotation.state.quotation;
      const quoteCustomer = customers.find((record) => record.id === quote.customerId);

      if (!quoteCustomer) {
        return <Navigate to={routePaths.missing} replace />;
      }

      if (page === 'editQuote') {
        if (quote.status !== 'Draft') {
          return <Navigate to={getPagePath('quote', quote.id)} replace />;
        }

        return (
          <QuotationBuilderPage quote={quote} customers={customers} go={go} scenario={scenario} />
        );
      }

      return (
        <QuotationDetailsPage quote={quote} customer={quoteCustomer} go={go} scenario={scenario} />
      );
    }

    case 'newQuote': {
      const selectedCustomer = customers.find((record) => record.id === selectedCustomerId);

      if (selectedCustomerId && !selectedCustomer) {
        return <Navigate to={routePaths.missing} replace />;
      }

      if (selectedCustomer?.isArchived) {
        return <Navigate to={routePaths.newQuote} replace />;
      }

      return (
        <QuotationBuilderPage
          customerId={selectedCustomerId}
          customers={customers}
          go={go}
          scenario={scenario}
        />
      );
    }

    case 'users':
      return <UserList scenario={scenario} />;

    case 'activity':
      return <History activities={activities} />;

    case 'settings':
      return <Settings scenario={scenario} />;

    case 'profile':
      return <Profile />;

    default:
      return (
        <SystemPage
          page={page === 'login' ? 'missing' : page}
          go={go}
          retry={() => go('dashboard')}
        />
      );
  }
}

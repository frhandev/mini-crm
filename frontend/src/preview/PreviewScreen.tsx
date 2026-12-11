import { Navigate, useParams, useSearchParams } from 'react-router';

import { pageNames, type Go, type Page } from '@/app/navigation';
import { getPagePath, routePaths } from '@/app/route-paths';

import type { Member } from '@/types/user';

import { Header } from '@/components/shared/Header';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { LoadingState } from '@/components/shared/ReadFeedback';
import { getReadFeedback } from '@/lib/read-request';
import { SystemPage } from '@/features/system/SystemPage';
import { Dashboard } from '@/features/dashboard/DashboardPage';

import { CustomersPage } from '@/features/customers/CustomersPage';
import { CustomerDetail } from '@/features/customers/CustomerDetailsPage';
import { CustomerForm } from '@/features/customers/CustomerFormPage';
import { useCustomerDirectory } from '@/features/customers/useCustomerDirectory';
import { useCustomerDetails } from '@/features/customers/useCustomerDetails';
import { QuotationsPage } from '@/features/quotations/QuotationsPage';
import { QuotationDetailsPage } from '@/features/quotations/QuotationDetailsPage';
import { QuotationBuilderPage } from '@/features/quotations/QuotationBuilderPage';
import { useQuotationDetails } from '@/features/quotations/useQuotationDetails';
import { useQuotationDirectory } from '@/features/quotations/useQuotationDirectory';

import { UserList } from '@/features/users/UsersPage';
import { Profile } from '@/features/profile/ProfilePage';
import { Settings } from '@/features/settings/SettingsPage';
import { History } from '@/features/activity/ActivityPage';

import { activities } from './fixtures';

import type { Scenario } from './types';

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
      <ScreenContent {...props} />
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

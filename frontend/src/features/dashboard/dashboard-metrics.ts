import type { Customer } from '@/types/customer';
import type { Status } from '@/types/quotation';
import type { QuotationResponse } from '../quotations/quotation-contracts.ts';
import { sumPersistedQuotationTotalsMinorUnits } from './dashboard-money.ts';

export const DASHBOARD_TIME_ZONE = 'Europe/Istanbul';
export type DashboardPeriod = 3 | 6;

const statuses: readonly Status[] = ['Draft', 'Sent', 'Accepted', 'Rejected'];

export type DashboardStatusRow = {
  status: Status;
  count: number;
  percentage: number;
  offset: number;
};

export type MonthlyQuotationPoint = {
  key: string;
  label: string;
  count: number;
  amount: bigint | null;
};

const monthParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: DASHBOARD_TIME_ZONE,
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: 'numeric',
});

const monthLabel = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'UTC',
  month: 'short',
  year: '2-digit',
});

const dashboardDate = new Intl.DateTimeFormat('tr-TR', {
  timeZone: DASHBOARD_TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatDashboardDate(asOf: Date): string {
  return dashboardDate.format(asOf);
}

function monthIndex(value: Date): number {
  const parts = monthParts.formatToParts(value);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);

  return year * 12 + month - 1;
}

function newest<T extends { id: string; createdAt: string }>(
  records: readonly T[],
  limit: number,
): T[] {
  return records
    .filter((record) => Number.isFinite(Date.parse(record.createdAt)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export function getDashboardStatusRows(
  quotes: readonly Pick<QuotationResponse, 'status'>[],
): DashboardStatusRow[] {
  const counts: Record<Status, number> = {
    Draft: 0,
    Sent: 0,
    Accepted: 0,
    Rejected: 0,
  };

  for (const quote of quotes) {
    counts[quote.status] += 1;
  }

  let offset = 0;

  return statuses.map((status) => {
    const count = counts[status];
    const percentage = quotes.length ? (count / quotes.length) * 100 : 0;
    const row = { status, count, percentage, offset };

    offset += percentage;

    return row;
  });
}

export function buildDashboardSummary(
  customers: readonly Customer[],
  quotes: readonly QuotationResponse[],
) {
  const statusRows = getDashboardStatusRows(quotes);
  const accepted = quotes.filter((quote) => quote.status === 'Accepted');

  return {
    customerCount: customers.length,
    activeCustomerCount: customers.filter((customer) => !customer.isArchived).length,
    quotationCount: quotes.length,
    draftCount: statusRows[0].count,
    acceptedCount: accepted.length,
    totalMinor: sumPersistedQuotationTotalsMinorUnits(quotes),
    acceptedMinor: sumPersistedQuotationTotalsMinorUnits(accepted),
    statusRows,
    recentQuotations: newest(quotes, 5),
    recentCustomers: newest(customers, 3),
  };
}

// Calendar months in Istanbul, not rolling 90/180-day windows.
export function getMonthlyQuotationTrend(
  quotes: readonly QuotationResponse[],
  asOf: Date,
  period: DashboardPeriod,
): MonthlyQuotationPoint[] {
  if (period !== 3 && period !== 6) {
    throw new RangeError('Invalid dashboard period.');
  }

  const cutoff = asOf.getTime();

  if (!Number.isFinite(cutoff)) {
    throw new RangeError('Invalid dashboard date.');
  }

  const current = monthIndex(asOf);
  const first = current - period + 1;

  const buckets = Array.from({ length: period }, (): QuotationResponse[] => []);

  for (const quote of quotes) {
    const created = Date.parse(quote.createdAt);

    if (!Number.isFinite(created) || created > cutoff) {
      continue;
    }

    const index = monthIndex(new Date(created));

    if (index >= first && index <= current) {
      buckets[index - first].push(quote);
    }
  }

  return buckets.map((items, offset) => {
    const index = first + offset;
    const year = Math.floor(index / 12);
    const month = index % 12;
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;
    const label = monthLabel.format(new Date(Date.UTC(year, month, 1)));

    return {
      key,
      label,
      count: items.length,
      amount: sumPersistedQuotationTotalsMinorUnits(items),
    };
  });
}

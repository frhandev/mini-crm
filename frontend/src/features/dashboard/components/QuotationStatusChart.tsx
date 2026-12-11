import { Panel } from '@/components/shared/Panel';
import { Empty } from '@/components/shared/Empty';
import { statusLabels } from '@/lib/status-labels';
import type { DashboardStatusRow } from '../dashboard-metrics';

export function QuotationStatusChart({
  rows,
  total,
}: {
  rows: DashboardStatusRow[];
  total: number;
}) {
  return (
    <Panel title="Teklif durumları">
      {total === 0 ? (
        <Empty text="Henüz teklif bulunmuyor." />
      ) : (
        <div className="distribution">
          <div className="ringchart">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              {rows
                .filter((row) => row.count > 0)
                .map(({ status, percentage, offset }) => (
                  <circle
                    key={status}
                    className={'arc ' + status}
                    cx="50"
                    cy="50"
                    r="41"
                    pathLength="100"
                    strokeDasharray={percentage - Math.min(1, percentage / 4) + ' 100'}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 50 50)"
                  />
                ))}
            </svg>
            <div>
              <strong>{total}</strong>
              <small>teklif</small>
            </div>
          </div>
          <ul>
            {rows.map((row) => (
              <li key={row.status}>
                <i className={'dot ' + row.status} />
                {statusLabels[row.status]}
                <b>{row.count}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

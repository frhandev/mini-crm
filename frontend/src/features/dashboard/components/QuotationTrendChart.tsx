import { useState } from 'react';
import { Panel } from '@/components/shared/Panel';
import { formatMinorUnits } from '../../quotations/quotation-money';
import type { QuotationResponse } from '../../quotations/quotation-contracts';
import { getMonthlyQuotationTrend, type DashboardPeriod } from '../dashboard-metrics';

const axisFormatter = new Intl.NumberFormat('tr-TR', {
  notation: 'compact',
  maximumFractionDigits: 2,
});

export function QuotationTrendChart({ quotes, asOf }: { quotes: QuotationResponse[]; asOf: Date }) {
  const [months, setMonths] = useState<DashboardPeriod>(6);
  const values = getMonthlyQuotationTrend(quotes, asOf, months).map((point) => ({
    ...point,
    // Number is used only for approximate SVG geometry and axis ticks.
    value: point.amount === null ? NaN : Number(point.amount) / 100,
  }));
  const valid = values.every((point) => Number.isFinite(point.value));
  const peak = valid ? Math.max(0, ...values.map((point) => point.value)) : 0;
  const step = Math.max(0.01, 10 ** Math.floor(Math.log10(peak / 4 || 1)));
  const max = Math.max(step * 4, Math.ceil(peak / (step * 4)) * step * 4);
  const points = valid
    ? values.map((point, index) => [
        62 + (index * 492) / (values.length - 1),
        140 - (point.value / max) * 120,
      ])
    : [];
  const line = points.map((point) => point.join(',')).join(' ');

  return (
    <Panel
      title="Teklif hareketi"
      action={
        <select
          aria-label="Grafik dönemi"
          value={months}
          onChange={(event) => setMonths(event.target.value === '3' ? 3 : 6)}
        >
          <option value={6}>Son 6 ay</option>
          <option value={3}>Son 3 ay</option>
        </select>
      }
    >
      <div className="chart-body">
        <div className="legend">
          <i />
          Oluşturulan teklif tutarı
        </div>
        {!valid ? (
          <p className="invalid" role="alert">
            Teklif tutarları hesaplanamadı.
          </p>
        ) : (
          <svg
            viewBox="0 0 582 170"
            role="img"
            aria-label={values
              .map((point) => point.key + ': ' + formatMinorUnits(point.amount))
              .join(', ')}
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <g key={n}>
                <line x1="60" x2="555" y1={20 + n * 30} y2={20 + n * 30} className="gridline" />
                <text x="48" y={24 + n * 30} textAnchor="end">
                  {axisFormatter.format((max * (4 - n)) / 4)} ₺
                </text>
              </g>
            ))}
            <polygon points={'62,140 ' + line + ' 554,140'} className="area" />
            <polyline points={line} className="chart-line" />
            {points.map(([x, y], index) => (
              <g key={values[index].key}>
                <circle cx={x} cy={y} r="4" className="point">
                  <title>{values[index].key + ': ' + formatMinorUnits(values[index].amount)}</title>
                </circle>
                <text x={x} y="163" textAnchor="middle">
                  {values[index].label}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </Panel>
  );
}

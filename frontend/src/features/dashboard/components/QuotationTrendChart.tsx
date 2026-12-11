import { Panel } from '@/components/shared/Panel';
import { formatMinorUnits, sumQuotationTotalsMinorUnits } from '../../quotations/quotation-money';
import type { Quote } from '@/types/quotation';
import { useState } from 'react';

export function QuotationTrendChart({ quotes }: { quotes: Quote[] }) {
  const [months, setMonths] = useState(6);
  const values = ['Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas']
    .map((month, i) => {
      const amount = sumQuotationTotalsMinorUnits(
        quotes.filter((q) => new Date(q.createdAt).getUTCMonth() === 5 + i),
      );
      return {
        month,
        amount,
        // Number is used only for approximate SVG geometry, not monetary totals.
        value: amount === null ? NaN : Number(amount) / 100,
      };
    })
    .slice(-months);
  const valid = values.every((v) => Number.isFinite(v.value));
  const max = valid
    ? Math.max(50000, Math.ceil(Math.max(...values.map((v) => v.value)) / 50000) * 50000)
    : 50000;
  const points = valid
    ? values.map((v, i) => [62 + (i * 492) / (months - 1), 140 - (v.value / max) * 120])
    : [];
  const line = points.map((p) => p.join(',')).join(' ');
  return (
    <Panel
      title="Teklif hareketi"
      action={
        <select
          aria-label="Grafik dönemi"
          value={months}
          onChange={(e) => setMonths(+e.target.value)}
        >
          <option value={6}>Son 6 ay</option>
          <option value={3}>Son 3 ay</option>
        </select>
      }
    >
      <div className="chart-body">
        <div className="legend">
          <i />
          Teklif tutarı
        </div>
        {!valid ? (
          <p className="invalid" role="alert">
            Teklif tutarları hesaplanamadı.
          </p>
        ) : (
          <svg
            viewBox="0 0 582 170"
            role="img"
            aria-label={values.map((v) => v.month + ' ' + formatMinorUnits(v.amount)).join(', ')}
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <g key={n}>
                <line x1="60" x2="555" y1={20 + n * 30} y2={20 + n * 30} className="gridline" />
                <text x="48" y={24 + n * 30} textAnchor="end">
                  {Math.round((max * (4 - n)) / 4000)} bin ₺
                </text>
              </g>
            ))}
            <polygon points={'62,140 ' + line + ' 554,140'} className="area" />
            <polyline points={line} className="chart-line" />
            {points.map(([x, y], i) => (
              <g key={x}>
                <circle cx={x} cy={y} r="4" className="point">
                  <title>{formatMinorUnits(values[i].amount)}</title>
                </circle>
                <text x={x} y="163" textAnchor="middle">
                  {values[i].month}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </Panel>
  );
}

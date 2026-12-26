import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Customer } from '@/types/customer';
import type { Scenario } from '@/preview/types';
import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Table } from '@/components/shared/Table';
import { Empty } from '@/components/shared/Empty';
import { PreviewNotice } from '@/preview/PreviewNotice';
import { Modal } from '@/components/shared/Modal';
import type { Status } from '@/types/quotation';
import { date } from '@/lib/formatters';
import { formatMinorUnits, unitPriceToMinorUnits, lineTotalMinorUnits } from './quotation-money';
import { statusLabels } from '@/lib/status-labels';
import type { Go } from '@/app/navigation';
import { useAuth } from '@/features/auth/useAuth';
import { quotationService } from './quotation-service';
import type { QuotationResponse } from './quotation-contracts';
import {
  getAllowedQuotationTransitions,
  getQuotationMutationError,
  getQuotationTransitionError,
  saveQuotationStatus,
  requiresQuotationReload,
} from './quotation-mutations';
import { QuotationWriteOutcomeUnknownError } from './http-quotations';

export function QuotationDetailsPage({
  quote,
  customer,
  go,
  scenario,
}: {
  quote: QuotationResponse;
  customer: Customer;
  go: Go;
  scenario: Scenario;
}) {
  const { user } = useAuth();
  const saving = useRef(false);
  const mounted = useRef(false);
  const [updated, setUpdated] = useState<QuotationResponse | null>(null);
  const [target, setTarget] = useState<Status | null>(null);
  const [pending, setPending] = useState(false);
  const [reloadRequired, setReloadRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  // Preview remounts this page when the location, actor or scenario changes.
  const q = updated ?? quote;
  const timeline: Status[] =
    q.status === 'Draft'
      ? ['Draft']
      : q.status === 'Sent'
        ? ['Draft', 'Sent']
        : ['Draft', 'Sent', q.status];
  const transitions = getAllowedQuotationTransitions(q.status);
  const blocked = target
    ? scenario === 'invalid'
      ? 'Bu durum geçişine izin verilmiyor.'
      : getQuotationTransitionError(q, customer, target)
    : undefined;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function openTransition(status: Status) {
    if (reloadRequired || saving.current || !transitions.includes(status)) {
      return;
    }
    setError(null);
    setSuccess(null);
    setDone(false);
    setTarget(status);
  }

  function closeTransition() {
    if (saving.current) return;
    setTarget(null);
    if (!reloadRequired) setError(null);
  }

  async function confirmTransition() {
    if (reloadRequired || !target || blocked || saving.current) {
      return;
    }
    saving.current = true;
    setPending(true);
    setError(null);

    try {
      const result = await saveQuotationStatus(
        quotationService,
        user,
        scenario,
        q.id,
        target,
        q.etag,
      );
      if (!mounted.current) return;
      if (result.status === 'updated') {
        if (result.quotation.customerId !== customer.id) {
          go('quote', result.quotation.id);
          return;
        }
        setUpdated(result.quotation);
        setSuccess('Teklif durumu güncellendi: ' + statusLabels[result.quotation.status] + '.');
      } else {
        setDone(true);
      }
      setTarget(null);
    } catch (cause) {
      if (mounted.current) {
        setError(getQuotationMutationError(cause, 'status'));
        if (cause instanceof QuotationWriteOutcomeUnknownError || requiresQuotationReload(cause)) {
          setReloadRequired(true);
        }
      }
    } finally {
      saving.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return (
    <>
      <Header title={q.reference} description={customer.companyName + ' · ' + date(q.createdAt)}>
        {q.status === 'Draft' && (
          <Button
            type="button"
            variant="outline"
            disabled={pending || reloadRequired}
            onClick={() => {
              if (!saving.current) go('editQuote', q.id);
            }}
          >
            Taslağı düzenle
          </Button>
        )}
        {transitions.map((s) => (
          <Button
            type="button"
            key={s}
            variant={s === 'Rejected' ? 'outline' : 'default'}
            disabled={pending || reloadRequired}
            onClick={() => openTransition(s)}
          >
            {s === 'Sent' ? 'Gönderildi işaretle' : s === 'Accepted' ? 'Kabul et' : 'Reddet'}
          </Button>
        ))}
      </Header>
      {reloadRequired && (
        <div className="actions">
          <p className="invalid" role="alert">
            {error ?? 'Tekrar işlem yapmadan önce güncel teklif listesini kontrol edin.'}
          </p>
          <Button type="button" variant="outline" onClick={() => go('quotes')}>
            Teklif listesine dön
          </Button>
        </div>
      )}
      <Panel title="Teklif kalemleri" action={<StatusBadge status={q.status} />}>
        {q.items.length ? (
          <Table heads={['Açıklama', 'Miktar', 'Birim fiyat', 'Tutar']}>
            {q.items.map((i, index) => (
              <tr key={index}>
                <td>{i.description}</td>
                <td>{i.quantity}</td>
                <td>{formatMinorUnits(unitPriceToMinorUnits(i.unitPrice))}</td>
                <td>{formatMinorUnits(lineTotalMinorUnits(i))}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty text="Bu taslakta henüz kalem yok." />
        )}
        <div className="summary">
          Teklif toplamı <strong>{formatMinorUnits(unitPriceToMinorUnits(q.totalAmount))}</strong>
        </div>
      </Panel>
      <Panel title="Durum geçmişi">
        <ol className="timeline">
          {timeline.map((s) => (
            <li key={s}>
              <StatusBadge status={s} />
            </li>
          ))}
        </ol>
      </Panel>
      {scenario === 'invalid' && (
        <p role="alert" className="invalid">
          Bu durum geçişine izin verilmiyor.
        </p>
      )}
      {success && (
        <p className="notice" role="status">
          {success}
        </p>
      )}
      {done && <PreviewNotice />}
      {target && (
        <Modal
          title={statusLabels[target] + ' olarak işaretle'}
          close={closeTransition}
          busy={pending}
        >
          {blocked ? (
            <p role="alert" className="invalid">
              {blocked}
            </p>
          ) : (
            <>
              <p>
                {q.reference} için yeni durum: {statusLabels[target]}.{' '}
                {target === 'Sent'
                  ? 'Bu işlem e-posta göndermez. Gönderildikten sonra kalemler düzenlenemez.'
                  : 'Bu karar teklif sürecini sonlandırır.'}
              </p>
              {error && (
                <p role="alert" className="invalid">
                  {error}
                </p>
              )}
              <Button
                type="button"
                disabled={pending || reloadRequired}
                onClick={() => {
                  void confirmTransition();
                }}
              >
                {pending
                  ? 'Kaydediliyor…'
                  : scenario === 'normal'
                    ? 'Durumu güncelle'
                    : 'Değişikliği önizle'}
              </Button>
            </>
          )}
          <Button type="button" variant="outline" disabled={pending} onClick={closeTransition}>
            Vazgeç
          </Button>
        </Modal>
      )}
    </>
  );
}

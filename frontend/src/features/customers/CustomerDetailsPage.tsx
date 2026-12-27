import { useRef, useState } from 'react';
import { Building2, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { Customer } from '@/types/customer';

import { StatusBadge } from '@/components/shared/StatusBadge';
import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Empty } from '@/components/shared/Empty';

import type { QuotationResponse } from '../quotations/quotation-contracts';
import { date } from '@/lib/formatters';

import { Modal } from '@/components/shared/Modal';
import { Tabs } from 'radix-ui';

import { QuotationTable } from '../quotations/components/QuotationTable';

import type { Go } from '@/app/navigation';
import { useAuth } from '@/features/auth/useAuth';

import { getCustomerQuotationHistory } from './customer-details';

import {
  archiveCustomerRecord,
  canArchiveCustomer,
  getCustomerArchiveError,
} from './customer-archive';

import { customerService } from './customer-service';

export function CustomerDetail({
  customer,
  quotes,
  go,
  admin,
}: {
  customer: Customer;
  quotes: QuotationResponse[];
  go: Go;
  admin: boolean;
}) {
  const { user } = useAuth();

  const saving = useRef(false);

  const [archive, setArchive] = useState(false);

  const [pending, setPending] = useState(false);

  const [archiveError, setArchiveError] = useState<string | null>(null);

  const [archivedCustomer, setArchivedCustomer] = useState<Customer | null>(null);

  const c = archivedCustomer ?? customer;

  const canArchive = admin && canArchiveCustomer(user, c);

  const history = getCustomerQuotationHistory(quotes, c.id);

  function openArchive() {
    if (!canArchive || saving.current) return;

    setArchiveError(null);
    setArchive(true);
  }

  function closeArchive() {
    if (saving.current) return;

    setArchiveError(null);
    setArchive(false);
  }

  async function confirmArchive() {
    if (!canArchive || saving.current) return;

    saving.current = true;

    setPending(true);
    setArchiveError(null);

    try {
      const updated = await archiveCustomerRecord(customerService, user, c);

      setArchivedCustomer(updated);

      setArchive(false);

      // Keep the lock after success
      // until this route unmounts.
    } catch (error) {
      saving.current = false;

      setArchiveError(getCustomerArchiveError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Header title={c.companyName} description="Müşteri kaydı ve teklif geçmişi">
        <Button variant="outline" onClick={() => go('editCustomer', c.id)}>
          Düzenle
        </Button>

        {!c.isArchived && (
          <Button onClick={() => go('newQuote', c.id)}>
            <Plus />
            Yeni Teklif
          </Button>
        )}
      </Header>

      {archivedCustomer && (
        <p role="status" className="notice">
          Müşteri arşivlendi. Kayıt ve teklif geçmişi korundu.
        </p>
      )}

      <Tabs.Root defaultValue="details" className="stack">
        <Tabs.List aria-label="Müşteri kaydı" className="record-tabs">
          <Tabs.Trigger value="details">Müşteri bilgileri</Tabs.Trigger>

          <Tabs.Trigger value="history">Teklif geçmişi ({history.length})</Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="details">
          <Panel title="Müşteri bilgileri" action={<Building2 />}>
            <dl className="facts">
              {[
                ['Yetkili', c.name],
                ['E-posta', c.email],
                ['Telefon', c.phone],
                ['Oluşturulma', date(c.createdAt)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}

              <div>
                <dt>Durum</dt>

                <dd>
                  <StatusBadge status={c.isArchived ? 'Archived' : 'Active'} />
                </dd>
              </div>
            </dl>

            {canArchive && (
              <div className="panel-foot">
                <Button variant="outline" onClick={openArchive}>
                  Müşteriyi arşivle
                </Button>
              </div>
            )}
          </Panel>
        </Tabs.Content>

        <Tabs.Content value="history">
          <Panel title="Teklif geçmişi">
            {history.length ? <QuotationTable rows={history} customers={[c]} go={go} /> : <Empty />}
          </Panel>
        </Tabs.Content>
      </Tabs.Root>

      {archive && (
        <Modal title="Müşteri arşivlensin mi?" close={closeArchive}>
          <p>
            {c.companyName} arşive taşınır. Kayıt ve teklif geçmişi korunur. Arşivlenen müşteri için
            yeni teklif oluşturulamaz.
          </p>

          {archiveError && (
            <p role="alert" className="invalid">
              {archiveError}
            </p>
          )}

          <div className="actions">
            <Button type="button" variant="outline" disabled={pending} onClick={closeArchive}>
              Vazgeç
            </Button>

            <Button
              type="button"
              disabled={pending || !canArchive}
              onClick={() => {
                void confirmArchive();
              }}
            >
              {pending ? 'Arşivleniyor…' : 'Arşivle'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

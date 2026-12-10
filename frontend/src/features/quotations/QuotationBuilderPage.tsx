import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { Customer } from '@/types/customer';
import type { Scenario } from '@/preview/types';
import type { Item, Quote } from '@/types/quotation';
import type { Go } from '@/app/navigation';

import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Empty } from '@/components/shared/Empty';
import { Modal } from '@/components/shared/Modal';
import { Field } from '@/components/shared/Field';

import { PreviewNotice } from '@/preview/PreviewNotice';
import { total } from '@/preview/calculations';
import { money } from '@/lib/formatters';

import { useAuth } from '@/features/auth/useAuth';

import { quotationService } from './mock-quotation-service';

import {
  getQuotationCustomerError,
  getQuotationCreationError,
  isValidQuotationItem,
  saveNewQuotation,
} from './quotation-creation';

type QuotationBuilderProps = {
  customers: Customer[];
  quote?: Quote;
  customerId?: string;
  go: Go;
  scenario: Scenario;
};

type EditableItem = Item & {
  key: number;
};

export function QuotationBuilderPage({
  customers,
  quote,
  customerId,
  go,
  scenario,
}: QuotationBuilderProps) {
  const { user } = useAuth();

  const saving = useRef(false);
  const mounted = useRef(false);

  const [selected, setSelected] = useState(quote?.customerId ?? customerId ?? '');

  const [lines, setLines] = useState<EditableItem[]>(() =>
    (quote?.items ?? []).map((item, key) => ({
      ...item,
      key,
    })),
  );

  const [dirty, setDirty] = useState(scenario === 'dirty');

  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [serverError, setServerError] = useState<string | undefined>();

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const customer = customers.find((record) => record.id === selected);

  const customerError = quote
    ? !selected
      ? 'Bir müşteri seçin.'
      : undefined
    : getQuotationCustomerError(customers, selected);

  const showErrors = submitted || scenario === 'invalid';

  function nextPage() {
    go(quote ? 'quote' : 'quotes', quote?.id);
  }

  function markChanged() {
    setDirty(true);
    setDone(false);
    setServerError(undefined);
  }

  function change(key: number, values: Partial<Item>) {
    if (saving.current) return;

    setLines((previous) =>
      previous.map((item) => (item.key === key ? { ...item, ...values } : item)),
    );

    markChanged();
  }

  function addLine() {
    if (saving.current) return;

    setLines((previous) => [
      ...previous,
      {
        key: (previous.at(-1)?.key ?? 0) + 1,
        description: '',
        quantity: 1,
        unitPrice: 0,
      },
    ]);

    markChanged();
  }

  function removeLine(key: number) {
    if (saving.current) return;

    setLines((previous) => previous.filter((item) => item.key !== key));

    markChanged();
  }

  function cancel() {
    if (saving.current) return;

    if (dirty) {
      setConfirm(true);
    } else {
      nextPage();
    }
  }

  async function save() {
    if (saving.current) return;

    setSubmitted(true);
    setServerError(undefined);
    setDone(false);

    if (
      scenario === 'invalid' ||
      customerError ||
      lines.some((item) => !isValidQuotationItem(item))
    ) {
      return;
    }

    // Updating existing drafts belongs to Task 26.
    if (quote) {
      setDone(true);
      return;
    }

    saving.current = true;
    setIsSaving(true);

    let result: Awaited<ReturnType<typeof saveNewQuotation>>;

    try {
      result = await saveNewQuotation(quotationService, user, scenario, selected, lines);
    } catch (error) {
      saving.current = false;

      if (mounted.current) {
        setIsSaving(false);

        setServerError(getQuotationCreationError(error));
      }

      return;
    }

    if (!mounted.current) return;

    if (result.status === 'preview') {
      saving.current = false;
      setIsSaving(false);
      setDone(true);
      return;
    }

    // Retain the lock until navigation unmounts the form.
    setDirty(false);

    go('quote', result.quotation.id);
  }

  function displayTotal(items: Item[]) {
    const amount = total(items);

    return Number.isFinite(amount) ? money(amount) : '—';
  }

  return (
    <>
      <Header
        title={quote ? 'Taslağı Düzenle' : 'Yeni Teklif'}
        description={quote?.reference ?? 'Teklif numarası kayıt sırasında sunucuda oluşturulur.'}
      />

      <form
        className="stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Panel title="Müşteri">
          <div className="form">
            <label className="field">
              Şirket
              <select
                value={selected}
                disabled={isSaving}
                aria-invalid={showErrors && !!customerError}
                aria-describedby={
                  showErrors && customerError ? 'quotation-customer-error' : undefined
                }
                onChange={(event) => {
                  if (saving.current) return;

                  setSelected(event.target.value);
                  markChanged();
                }}
              >
                <option value="">Müşteri seçin</option>

                {customers
                  .filter((record) => !record.isArchived || record.id === quote?.customerId)
                  .map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.companyName}
                    </option>
                  ))}
              </select>
            </label>

            {customer && (
              <p>
                {customer.name} · {customer.email}
              </p>
            )}

            {showErrors && customerError && (
              <p id="quotation-customer-error" className="invalid" role="alert">
                {customerError}
              </p>
            )}
          </div>
        </Panel>

        <Panel
          title="Teklif kalemleri"
          action={
            <Button type="button" variant="outline" disabled={isSaving} onClick={addLine}>
              <Plus />
              Kalem ekle
            </Button>
          }
        >
          {!lines.length && <Empty text="Taslağa ilk teklif kalemini ekleyin." />}

          {lines.map((item, index) => (
            <div className="item-row" key={item.key}>
              <Field
                label={'Kalem ' + (index + 1)}
                placeholder="Hizmet açıklaması"
                value={item.description}
                disabled={isSaving}
                error={showErrors && !item.description.trim() ? 'Açıklama girin.' : undefined}
                onChange={(event) =>
                  change(item.key, {
                    description: event.target.value,
                  })
                }
              />

              <Field
                label="Miktar"
                type="number"
                min="0"
                step="any"
                disabled={isSaving}
                value={Number.isNaN(item.quantity) ? '' : item.quantity}
                error={
                  showErrors && (!Number.isFinite(item.quantity) || item.quantity <= 0)
                    ? "Miktar 0'dan büyük olmalıdır."
                    : undefined
                }
                onChange={(event) =>
                  change(item.key, {
                    quantity: event.currentTarget.valueAsNumber,
                  })
                }
              />

              <Field
                label="Birim fiyat (₺)"
                type="number"
                min="0"
                step="any"
                disabled={isSaving}
                value={Number.isNaN(item.unitPrice) ? '' : item.unitPrice}
                error={
                  showErrors && (!Number.isFinite(item.unitPrice) || item.unitPrice < 0)
                    ? 'Geçerli bir birim fiyat girin.'
                    : undefined
                }
                onChange={(event) =>
                  change(item.key, {
                    unitPrice: event.currentTarget.valueAsNumber,
                  })
                }
              />

              <strong>{displayTotal([item])}</strong>

              <Button
                type="button"
                variant="ghost"
                disabled={isSaving}
                aria-label={'Kalem ' + (index + 1) + ' sil'}
                onClick={() => removeLine(item.key)}
              >
                <Trash2 />
              </Button>
            </div>
          ))}

          <div className="summary">
            Teklif toplamı
            <strong>{displayTotal(lines)}</strong>
          </div>
        </Panel>

        {serverError && (
          <p className="invalid" role="alert">
            {serverError}
          </p>
        )}

        {dirty && <p className="muted">Kaydedilmemiş değişiklikler var.</p>}

        {scenario === 'invalid' && (
          <p className="invalid">Örnek doğrulama hatası: Kalem bilgilerini kontrol edin.</p>
        )}

        <div className="actions">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Kaydediliyor…' : 'Taslağı kaydet'}
          </Button>

          <Button type="button" variant="outline" disabled={isSaving} onClick={cancel}>
            Vazgeç
          </Button>
        </div>

        {done && <PreviewNotice />}
      </form>

      {confirm && (
        <Modal title="Taslak kapatılsın mı?" close={() => setConfirm(false)}>
          <p>Kaydedilmemiş değişiklikler kaybolacak.</p>

          <Button type="button" onClick={nextPage}>
            Değişiklikleri bırak
          </Button>

          <Button type="button" variant="outline" onClick={() => setConfirm(false)}>
            Düzenlemeye dön
          </Button>
        </Modal>
      )}
    </>
  );
}

import { useEffect, useRef, useState, type FormEvent } from 'react';

import { useForm, useFieldArray, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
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
  saveNewQuotation,
} from './quotation-creation';

import {
  quotationFormSchema,
  getQuotationFormDefaults,
  createEmptyQuotationItem,
  type QuotationFormValues,
} from './quotation-schema';

type QuotationBuilderProps = {
  customers: Customer[];
  quote?: Quote;
  customerId?: string;
  go: Go;
  scenario: Scenario;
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

  const [isSaving, setIsSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationFormSchema),

    defaultValues: getQuotationFormDefaults(quote, customerId),

    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const selected = useWatch({
    control,
    name: 'customerId',
  });

  const items =
    useWatch({
      control,
      name: 'items',
    }) ?? [];

  const dirty = isDirty || scenario === 'dirty';

  const customer = customers.find((record) => record.id === selected);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  function nextPage() {
    go(quote ? 'quote' : 'quotes', quote?.id);
  }

  function clearFeedback() {
    setDone(false);
    clearErrors('root');
  }

  function addLine() {
    if (saving.current) return;

    append(createEmptyQuotationItem());
    clearFeedback();
  }

  function removeLine(index: number) {
    if (saving.current) return;

    remove(index);
    clearFeedback();
  }

  function cancel() {
    if (saving.current) return;

    if (dirty) {
      setConfirm(true);
    } else {
      nextPage();
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving.current) return;

    saving.current = true;

    let created = false;

    clearFeedback();

    try {
      await handleSubmit(async (values) => {
        if (!mounted.current || scenario === 'invalid') {
          return;
        }

        // Preserve the historical customer in
        // an existing draft preview.
        const retainsOriginalCustomer =
          quote?.customerId === values.customerId &&
          customers.some((record) => record.id === values.customerId);

        const customerError = retainsOriginalCustomer
          ? undefined
          : getQuotationCustomerError(customers, values.customerId);

        if (customerError) {
          setError('customerId', {
            type: 'validate',
            message: customerError,
          });

          return;
        }

        // Existing draft writes belong to Task 26.
        if (quote) {
          setDone(true);
          return;
        }

        setIsSaving(true);

        const result = await saveNewQuotation(
          quotationService,
          user,
          scenario,
          values.customerId,
          values.items,
        );

        if (result.status === 'created') {
          created = true;

          if (mounted.current) {
            go('quote', result.quotation.id);
          }

          return;
        }

        if (mounted.current) {
          setDone(true);
        }
      })();
    } catch (error) {
      if (mounted.current) {
        setError('root.server', {
          message: getQuotationCreationError(error),
        });
      }
    } finally {
      // Keep the lock after a successful creation.
      if (!created) {
        saving.current = false;

        if (mounted.current) {
          setIsSaving(false);
        }
      }
    }
  }

  function displayTotal(values: Item[]) {
    const amount = total(values);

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
        onChange={clearFeedback}
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <Panel title="Müşteri">
          <div className="form">
            <label className="field">
              Şirket
              <select
                {...register('customerId')}
                disabled={isSaving}
                aria-invalid={!!errors.customerId}
                aria-describedby={errors.customerId ? 'quotation-customer-error' : undefined}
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

            {errors.customerId?.message && (
              <p id="quotation-customer-error" className="invalid" role="alert">
                {errors.customerId.message}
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
          {!fields.length && <Empty text="Taslağa ilk teklif kalemini ekleyin." />}

          {fields.map((field, index) => {
            const item = items[index];

            return (
              <div className="item-row" key={field.id}>
                <Field
                  label={'Kalem ' + (index + 1)}
                  placeholder="Hizmet açıklaması"
                  {...register(`items.${index}.description`)}
                  readOnly={isSaving}
                  error={errors.items?.[index]?.description?.message}
                />

                <Field
                  label="Miktar"
                  type="number"
                  min="0"
                  step="any"
                  {...register(`items.${index}.quantity`, {
                    valueAsNumber: true,
                  })}
                  readOnly={isSaving}
                  error={errors.items?.[index]?.quantity?.message}
                />

                <Field
                  label="Birim fiyat (₺)"
                  type="number"
                  min="0"
                  step="any"
                  {...register(`items.${index}.unitPrice`, {
                    valueAsNumber: true,
                  })}
                  readOnly={isSaving}
                  error={errors.items?.[index]?.unitPrice?.message}
                />

                <strong>{item ? displayTotal([item]) : '—'}</strong>

                <Button
                  type="button"
                  variant="ghost"
                  disabled={isSaving}
                  aria-label={'Kalem ' + (index + 1) + ' sil'}
                  onClick={() => removeLine(index)}
                >
                  <Trash2 />
                </Button>
              </div>
            );
          })}

          <div className="summary">
            Teklif toplamı
            <strong>{displayTotal(items)}</strong>
          </div>
        </Panel>

        {errors.root?.server?.message && (
          <p className="invalid" role="alert">
            {errors.root.server.message}
          </p>
        )}

        {dirty && (
          <p className="muted" role="status">
            Kaydedilmemiş değişiklikler var.
          </p>
        )}

        {scenario === 'invalid' && (
          <p className="invalid">Örnek doğrulama hatası: Kalem bilgilerini kontrol edin.</p>
        )}

        <div className="actions">
          <Button type="submit" disabled={isSaving || scenario === 'invalid'}>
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

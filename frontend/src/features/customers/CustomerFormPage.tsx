import { isMockMode } from '../auth/auth-mode';

import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';

import type { Customer } from '@/types/customer';
import type { Scenario } from '@/preview/types';

import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Field } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { PreviewNotice } from '@/preview/PreviewNotice';

import type { Go } from '@/app/navigation';
import { useAuth } from '@/features/auth/useAuth';

import { createCustomerSchema, type CreateCustomerFormValues } from './customer-schema';

import { getCustomerFormValues, saveCustomerForm, getCustomerFormError } from './customer-form';

import { customerService } from './customer-service';

type CustomerFormProps = {
  customer?: Customer;
  go: Go;
  scenario: Scenario;
};

export function CustomerForm({ customer, go, scenario }: CustomerFormProps) {
  const { user } = useAuth();

  const saving = useRef(false);

  const [saved, setSaved] = useState<Customer | null>(null);

  const [previewDone, setPreviewDone] = useState(false);

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CreateCustomerFormValues>({
    resolver: zodResolver(createCustomerSchema),

    defaultValues: getCustomerFormValues(customer),

    mode: 'onSubmit',
  });

  async function save(values: CreateCustomerFormValues) {
    if (saving.current || scenario === 'invalid') {
      return;
    }

    if (scenario !== 'normal') {
      setPreviewDone(true);
      return;
    }

    if (customer && !isDirty) return;

    saving.current = true;

    clearErrors('root');

    try {
      const result = await saveCustomerForm(
        customerService,
        user,
        customer?.id,
        values,
        customer?.etag,
      );

      reset(getCustomerFormValues(result));

      setSaved(result);

      // Keep the lock after success
      // until leaving this form.
    } catch (error) {
      saving.current = false;

      setError('root.server', {
        message: getCustomerFormError(error),
      });
    }
  }

  function leaveForm() {
    if (saved || !customer) {
      go('customers');
    } else {
      go('customer', customer.id);
    }
  }

  function cancel() {
    if (saving.current && !saved) return;

    if (!saved && isDirty) {
      setConfirmDiscard(true);
    } else {
      leaveForm();
    }
  }

  const readOnly = isSubmitting || saved !== null;

  const unchangedEdit = !!customer && scenario === 'normal' && !isDirty;

  return (
    <>
      <Header
        title={customer ? 'Müşteriyi Düzenle' : 'Yeni Müşteri'}
        description="Şirket ve yetkili kişi bilgilerini girin."
      />

      <Panel title="İletişim bilgileri">
        <form
          className="form"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(save)(event);
          }}
        >
          {customer?.isArchived && (
            <p className="notice">Arşiv kaydı · Düzenleme kaydı yeniden etkinleştirmez.</p>
          )}

          <div className="fields">
            <Field
              label="Yetkili adı"
              {...register('name')}
              readOnly={readOnly}
              error={errors.name?.message}
            />

            <Field
              label="Şirket adı"
              {...register('companyName')}
              readOnly={readOnly}
              error={errors.companyName?.message}
            />

            <Field
              label="E-posta"
              type="email"
              {...register('email')}
              readOnly={readOnly}
              error={
                scenario === 'invalid' ? 'Geçerli bir e-posta adresi girin.' : errors.email?.message
              }
            />

            <Field
              label="Telefon"
              type="tel"
              {...register('phone')}
              readOnly={readOnly}
              error={errors.phone?.message}
            />
          </div>

          {errors.root?.server?.message && (
            <p role="alert" className="invalid">
              {errors.root.server.message}
            </p>
          )}

          {!saved && isDirty && (
            <p role="status" className="notice">
              Kaydedilmemiş değişiklikler var.
            </p>
          )}

          {saved && (
            <p role="status" className="notice">
              {customer ? 'Müşteri güncellendi.' : 'Müşteri oluşturuldu.'}
              {isMockMode && ' Kayıt sayfa yenilenene kadar bellekte saklanır.'}
            </p>
          )}

          <div className="actions">
            {saved ? (
              <Button type="button" onClick={() => go('customer', saved.id)}>
                Müşteriyi görüntüle
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={isSubmitting || scenario === 'invalid' || unchangedEdit}
              >
                {isSubmitting ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>
            )}

            <Button type="button" variant="outline" disabled={isSubmitting} onClick={cancel}>
              {saved ? 'Listeye dön' : 'Vazgeç'}
            </Button>

            {customer && !saved && isDirty && (
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => reset()}
              >
                Değişiklikleri sıfırla
              </Button>
            )}
          </div>

          {previewDone && <PreviewNotice />}
        </form>
      </Panel>

      {confirmDiscard && (
        <Modal title="Değişiklikler silinsin mi?" close={() => setConfirmDiscard(false)}>
          <p>Kaydedilmemiş değişiklikler kaybolacak.</p>

          <div className="actions">
            <Button type="button" variant="outline" onClick={() => setConfirmDiscard(false)}>
              Düzenlemeye devam et
            </Button>

            <Button type="button" onClick={leaveForm}>
              Değişiklikleri sil
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

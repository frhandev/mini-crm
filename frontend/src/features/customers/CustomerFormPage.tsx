import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/button';

import type { Customer } from '@/types/customer';
import type { Scenario } from '@/preview/types';

import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Field } from '@/components/shared/Field';
import { PreviewNotice } from '@/preview/PreviewNotice';

import type { Go } from '@/app/navigation';

import { useAuth } from '@/features/auth/useAuth';
import { ApiError } from '@/lib/api-error';

import { createCustomerSchema, type CreateCustomerFormValues } from './customer-schema';

import { customerService } from './mock-customer-service';

type CustomerFormProps = {
  customer?: Customer;
  go: Go;
  scenario: Scenario;
};

export function CustomerForm({ customer, go, scenario }: CustomerFormProps) {
  return customer ? (
    <EditCustomerPreview customer={customer} go={go} scenario={scenario} />
  ) : (
    <CreateCustomerForm go={go} scenario={scenario} />
  );
}

function CreateCustomerForm({ go, scenario }: Omit<CustomerFormProps, 'customer'>) {
  const { user } = useAuth();

  const saving = useRef(false);

  const [created, setCreated] = useState<Customer | null>(null);

  const [previewDone, setPreviewDone] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CreateCustomerFormValues>({
    resolver: zodResolver(createCustomerSchema),

    defaultValues: {
      name: '',
      companyName: '',
      email: '',
      phone: '',
    },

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

    saving.current = true;

    clearErrors('root');

    try {
      const result = await customerService.createCustomer(user, values);

      setCreated(result);

      // Keep the lock after success
      // until leaving this form.
    } catch (error) {
      saving.current = false;

      setError('root.server', {
        message:
          error instanceof ApiError &&
          (error.status === 400 || error.status === 401 || error.status === 403)
            ? error.message
            : 'Müşteri kaydedilemedi. Lütfen tekrar deneyin.',
      });
    }
  }

  const readOnly = isSubmitting || created !== null;

  return (
    <>
      <Header title="Yeni Müşteri" description="Şirket ve yetkili kişi bilgilerini girin." />

      <Panel title="İletişim bilgileri">
        <form
          className="form"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(save)(event);
          }}
        >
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

          {created && (
            <p role="status" className="notice">
              Müşteri oluşturuldu. Kayıt sayfa yenilenene kadar bellekte saklanır.
            </p>
          )}

          <div className="actions">
            {created ? (
              <Button type="button" onClick={() => go('customer', created.id)}>
                Müşteriyi görüntüle
              </Button>
            ) : (
              <Button type="submit" disabled={isSubmitting || scenario === 'invalid'}>
                {isSubmitting ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => go('customers')}
            >
              {created ? 'Listeye dön' : 'Vazgeç'}
            </Button>
          </div>

          {previewDone && <PreviewNotice />}
        </form>
      </Panel>
    </>
  );
}

// Task 17 will activate editing.
// Preserve the existing preview behavior here.
function EditCustomerPreview({
  customer,
  go,
  scenario,
}: {
  customer: Customer;
  go: Go;
  scenario: Scenario;
}) {
  const [done, setDone] = useState(false);

  return (
    <>
      <Header title="Müşteriyi Düzenle" description="Şirket ve yetkili kişi bilgilerini girin." />

      <Panel title="İletişim bilgileri">
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            setDone(true);
          }}
        >
          {customer.isArchived && (
            <p className="notice">Arşiv kaydı · Düzenleme politikası henüz belirlenmedi.</p>
          )}

          <div className="fields">
            <Field label="Yetkili adı" defaultValue={customer.name} />

            <Field label="Şirket adı" defaultValue={customer.companyName} />

            <Field
              label="E-posta"
              type="email"
              defaultValue={customer.email}
              error={scenario === 'invalid' ? 'Geçerli bir e-posta adresi girin.' : undefined}
            />

            <Field label="Telefon" type="tel" defaultValue={customer.phone} />
          </div>

          <div className="actions">
            <Button type="submit">Kaydet</Button>

            <Button type="button" variant="outline" onClick={() => go('customer', customer.id)}>
              Vazgeç
            </Button>
          </div>

          {done && <PreviewNotice />}
        </form>
      </Panel>
    </>
  );
}

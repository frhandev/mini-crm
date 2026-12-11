import { Field } from '@/components/shared/Field';
import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Button } from '@/components/ui/button';
import { PreviewNotice } from '@/preview/PreviewNotice';
import type { Scenario } from '@/preview/types';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { getAccountError, runAccountMutation } from '@/lib/account-policy';
import { companySettingsService } from './mock-company-settings-service';

export function Settings({ scenario }: { scenario: Scenario }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(() => companySettingsService.getSettings(user));
  const [companyName, setCompanyName] = useState(saved.companyName);
  const [contactEmail, setContactEmail] = useState(saved.contactEmail);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const dirty = companyName !== saved.companyName || contactEmail !== saved.contactEmail;

  function clearFeedback() {
    setDone(false);
    setSuccess(false);
    setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    if (scenario === 'invalid') {
      setError('Örnek doğrulama hatası: Şirket bilgilerini kontrol edin.');
      return;
    }
    try {
      const result = runAccountMutation(scenario, () =>
        companySettingsService.updateSettings(user, { companyName, contactEmail }),
      );
      if (result.status === 'preview') {
        setDone(true);
        return;
      }
      setSaved(result.value);
      setCompanyName(result.value.companyName);
      setContactEmail(result.value.contactEmail);
      setSuccess(true);
    } catch (cause) {
      setError(getAccountError(cause));
    }
  }

  return (
    <>
      <Header title="Şirket Ayarları" description="Şirket ve uygulama bilgilerini yönetin." />
      <Panel title="Şirket bilgileri">
        <form className="form" noValidate onSubmit={submit} onChange={clearFeedback}>
          <div className="fields">
            <Field
              label="Şirket adı"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              maxLength={150}
              required
            />
            <Field
              label="İletişim e-postası"
              type="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              maxLength={254}
              required
            />
            <Field label="Uygulama dili" value="Türkçe" readOnly />
            <Field label="Para birimi" value="Türk lirası (TRY)" readOnly />
          </div>
          <div className="actions">
            <Button type="submit" disabled={!dirty}>
              Kaydet
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!dirty}
              onClick={() => {
                setCompanyName(saved.companyName);
                setContactEmail(saved.contactEmail);
                clearFeedback();
              }}
            >
              Vazgeç
            </Button>
          </div>
          {error && (
            <p className="invalid" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="notice" role="status">
              Şirket ayarları kaydedildi.
            </p>
          )}
          {done && <PreviewNotice />}
        </form>
      </Panel>
    </>
  );
}

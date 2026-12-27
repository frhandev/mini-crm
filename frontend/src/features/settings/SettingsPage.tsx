import { Field } from '@/components/shared/Field';
import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { Button } from '@/components/ui/button';
import { PreviewNotice } from '@/preview/PreviewNotice';
import type { Scenario } from '@/preview/types';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { getAccountError } from '@/lib/account-policy';
import { companySettingsService } from './company-settings-service';
import type { CompanySettings } from './mock-company-settings-service';

export function Settings({ scenario }: { scenario: Scenario }) {
  const { user } = useAuth();

  const [saved, setSaved] = useState<CompanySettings | null>(null);

  const [companyName, setCompanyName] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const mutationLock = useRef(false);
  const mounted = useRef(false);

  const dirty =
    saved !== null && (companyName !== saved.companyName || contactEmail !== saved.contactEmail);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const result = await companySettingsService.getSettings(user);

        if (!active) return;

        setSaved(result);
        setCompanyName(result.companyName);
        setContactEmail(result.contactEmail);
        setLoadError('');
      } catch (cause) {
        if (!active) return;

        setSaved(null);
        setLoadError(getAccountError(cause));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  function clearFeedback() {
    setDone(false);
    setSuccess(false);
    setError('');
  }

  function reload() {
    if (mutationLock.current) return;

    setLoading(true);
    setLoadError('');
    clearFeedback();

    setReloadKey((value) => value + 1);
  }

  function cancel() {
    if (!saved || mutationLock.current) return;

    setCompanyName(saved.companyName);
    setContactEmail(saved.contactEmail);

    clearFeedback();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!saved || !dirty || loading || mutationLock.current) {
      return;
    }

    clearFeedback();

    if (scenario === 'invalid') {
      setError('Örnek doğrulama hatası: Şirket bilgilerini kontrol edin.');

      return;
    }

    if (scenario !== 'normal') {
      setDone(true);
      return;
    }

    mutationLock.current = true;
    setSaving(true);

    try {
      const result = await companySettingsService.updateSettings(user, {
        companyName,
        contactEmail,
      });

      if (!mounted.current) return;

      setSaved(result);
      setCompanyName(result.companyName);
      setContactEmail(result.contactEmail);
      setSuccess(true);
    } catch (cause) {
      if (mounted.current) {
        setError(getAccountError(cause));
      }
    } finally {
      mutationLock.current = false;

      if (mounted.current) {
        setSaving(false);
      }
    }
  }

  return (
    <>
      <Header title="Şirket Ayarları" description="Şirket ve uygulama bilgilerini yönetin." />

      <Panel title="Şirket bilgileri">
        {loading ? (
          <p role="status">Şirket ayarları yükleniyor…</p>
        ) : loadError ? (
          <div className="stack">
            <p className="invalid" role="alert">
              {loadError}
            </p>

            <Button type="button" variant="outline" onClick={reload}>
              Tekrar deneyin
            </Button>
          </div>
        ) : saved ? (
          <form
            className="form"
            noValidate
            onSubmit={submit}
            onChange={clearFeedback}
            aria-busy={saving}
          >
            <div className="fields">
              <Field
                label="Şirket adı"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                maxLength={150}
                disabled={saving}
                required
              />

              <Field
                label="İletişim e-postası"
                type="email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                maxLength={254}
                disabled={saving}
                required
              />

              <Field label="Uygulama dili" value="Türkçe" readOnly />

              <Field label="Para birimi" value="Türk lirası (TRY)" readOnly />
            </div>

            <div className="actions">
              <Button type="submit" disabled={!dirty || saving}>
                {saving ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>

              <Button type="button" variant="outline" disabled={!dirty || saving} onClick={cancel}>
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
        ) : null}
      </Panel>
    </>
  );
}

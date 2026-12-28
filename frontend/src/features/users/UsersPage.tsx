import { Empty } from '@/components/shared/Empty';
import { Field } from '@/components/shared/Field';
import { Header } from '@/components/shared/Header';
import { Modal } from '@/components/shared/Modal';
import { Panel } from '@/components/shared/Panel';
import { SearchBox } from '@/components/shared/SearchBox';
import { Table } from '@/components/shared/Table';
import { Button } from '@/components/ui/button';
import { PreviewNotice } from '@/preview/PreviewNotice';
import type { Scenario } from '@/preview/types';
import type { Member } from '@/types/user';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { isMockMode } from '../auth/auth-mode';
import { accountMessages, getAccountError } from '@/lib/account-policy';
import { userManagementService } from './user-management-service';
import type { CreateMemberInput } from './user-management-contracts';

type Dialog = { kind: 'new' } | { kind: 'edit' | 'disable'; member: Member };

const passwordMessage =
  'Parola en az 12 karakter olmalı; büyük harf, küçük harf, rakam ve özel karakter içermelidir.';

export function UserList({ scenario }: { scenario: Scenario }) {
  const { user, refreshUser } = useAuth();

  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const mutationLock = useRef(false);
  const refreshLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadMembers() {
      try {
        const result = await userManagementService.getMembers(user);

        if (!active) return;

        setMembers(result);
        setLoadError('');
      } catch (cause) {
        if (!active) return;

        setMembers([]);
        setLoadError(getAccountError(cause));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMembers();

    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  const rows = members.filter(
    (member) =>
      (!role || String(member.admin) === role) &&
      (member.name + ' ' + member.email)
        .toLocaleLowerCase('tr-TR')
        .includes(search.trim().toLocaleLowerCase('tr-TR')),
  );

  const selected = dialog && dialog.kind !== 'new' ? dialog.member : undefined;

  const self = selected?.id === user?.id;

  function reload() {
    if (mutationLock.current || refreshLock.current) return;

    setLoading(true);
    setLoadError('');
    setReloadKey((value) => value + 1);
  }

  function open(next: Dialog) {
    if (mutationLock.current || refreshLock.current || loading || loadError) {
      return;
    }

    setError('');
    setSuccess('');
    setDone(false);
    setDialog(next);
  }

  function close() {
    if (mutationLock.current) return;

    setDialog(null);
    setError('');
  }

  async function refreshOwnAccount() {
    if (refreshLock.current) return;

    refreshLock.current = true;

    if (mounted.current) {
      setRefreshing(true);
      setRefreshError('');
    }

    try {
      await refreshUser();
    } catch {
      if (mounted.current) {
        setRefreshError('Hesap kaydedildi ancak oturum bilgileri yenilenemedi.');
      }
    } finally {
      refreshLock.current = false;

      if (mounted.current) {
        setRefreshing(false);
      }
    }
  }

  async function perform(action: () => Promise<Member>, message: string) {
    if (mutationLock.current || refreshLock.current) {
      return;
    }

    setError('');

    if (scenario === 'invalid') {
      setError('Örnek doğrulama hatası: Bilgileri kontrol edin.');

      return;
    }

    if (scenario !== 'normal') {
      setDone(true);
      setDialog(null);
      return;
    }

    mutationLock.current = true;
    setSaving(true);

    try {
      const saved = await action();

      if (mounted.current) {
        setMembers((current) => {
          const exists = current.some((member) => member.id === saved.id);

          return exists
            ? current.map((member) => (member.id === saved.id ? saved : member))
            : [...current, saved];
        });

        setSuccess(message);
        setDialog(null);
      }

      // Session refresh must not depend on page mounting.
      if (saved.id === user?.id) {
        await refreshOwnAccount();
      }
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!dialog || dialog.kind === 'disable' || mutationLock.current || refreshLock.current) {
      return;
    }

    const data = new FormData(event.currentTarget);

    const selectedRole = self ? (selected?.admin ? 'admin' : 'sales') : data.get('role');

    if (selectedRole !== 'admin' && selectedRole !== 'sales') {
      setError(accountMessages.role);
      return;
    }

    const input: CreateMemberInput = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      admin: selectedRole === 'admin',
    };

    if (dialog.kind === 'new' && !isMockMode) {
      const password = String(data.get('password') ?? '');

      if (password.length < 12 || password.length > 256 || !password.trim()) {
        setError(passwordMessage);
        return;
      }

      input.password = password;
    }

    const currentDialog = dialog;

    void perform(
      () =>
        currentDialog.kind === 'new'
          ? userManagementService.createMember(user, input)
          : userManagementService.updateMember(user, currentDialog.member.id, input),
      currentDialog.kind === 'new' ? 'Kullanıcı oluşturuldu.' : 'Kullanıcı güncellendi.',
    );
  }

  return (
    <>
      <Header
        title="Kullanıcılar"
        description="Çalışma alanındaki kullanıcıları ve rollerini yönetin."
      >
        <Button
          type="button"
          disabled={loading || saving || refreshing || !!loadError}
          onClick={() => open({ kind: 'new' })}
        >
          <Plus /> Yeni Kullanıcı
        </Button>
      </Header>

      <Panel title="Ekip üyeleri">
        <div className="toolbar">
          <SearchBox value={search} change={setSearch} hint="Ad veya e-posta ara" />

          <select
            aria-label="Rol filtresi"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="">Tüm roller</option>
            <option value="true">Yönetici</option>
            <option value="false">Satış çalışanı</option>
          </select>

          <Button
            type="button"
            variant="outline"
            disabled={loading || saving || refreshing}
            onClick={reload}
          >
            Yenile
          </Button>
        </div>

        {loading ? (
          <p role="status">Kullanıcılar yükleniyor…</p>
        ) : loadError ? (
          <div className="stack">
            <p className="invalid" role="alert">
              {loadError}
            </p>

            <Button type="button" variant="outline" onClick={reload}>
              Tekrar deneyin
            </Button>
          </div>
        ) : rows.length ? (
          <Table heads={['Ad soyad', 'E-posta', 'Rol', 'Hesap', 'İşlemler']}>
            {rows.map((member) => (
              <tr key={member.id}>
                <td>
                  {member.name}
                  {member.id === user?.id ? ' (Siz)' : ''}
                </td>

                <td>{member.email}</td>

                <td>{member.admin ? 'Yönetici' : 'Satış çalışanı'}</td>

                <td>{member.active ? 'Aktif' : 'Pasif'}</td>

                <td>
                  <div className="actions">
                    <button
                      type="button"
                      className="link"
                      disabled={saving || refreshing}
                      onClick={() =>
                        open({
                          kind: 'edit',
                          member,
                        })
                      }
                    >
                      Düzenle
                    </button>

                    {member.active && member.id !== user?.id && (
                      <button
                        type="button"
                        disabled={saving || refreshing}
                        onClick={() =>
                          open({
                            kind: 'disable',
                            member,
                          })
                        }
                      >
                        Pasifleştir
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty text="Aramanıza uygun kullanıcı bulunamadı." />
        )}
      </Panel>

      {success && (
        <p className="notice" role="status">
          {success}
        </p>
      )}

      {refreshing && <p role="status">Oturum bilgileri yenileniyor…</p>}

      {refreshError && (
        <div className="stack">
          <p className="invalid" role="alert">
            {refreshError}
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={refreshing || saving}
            onClick={() => void refreshOwnAccount()}
          >
            Oturum bilgilerini yenile
          </Button>
        </div>
      )}

      {done && <PreviewNotice />}

      {dialog && (
        <Modal
          title={
            dialog.kind === 'disable'
              ? 'Hesap pasifleştirilsin mi?'
              : dialog.kind === 'new'
                ? 'Yeni Kullanıcı'
                : 'Kullanıcıyı Düzenle'
          }
          close={close}
        >
          {dialog.kind === 'disable' ? (
            <>
              <p>
                {dialog.member.name} hesabı pasifleştirilecek. Kullanıcı giriş yapamayacak; kayıt
                silinmeyecek.
              </p>

              {error && (
                <p className="invalid" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void perform(
                    () => userManagementService.deactivateMember(user, dialog.member.id),
                    'Kullanıcı pasifleştirildi.',
                  )
                }
              >
                {saving ? 'İşleniyor…' : 'Pasifleştir'}
              </Button>

              <Button type="button" variant="outline" disabled={saving} onClick={close}>
                Vazgeç
              </Button>
            </>
          ) : (
            <form
              className="stack"
              noValidate
              onSubmit={submit}
              onChange={() => setError('')}
              aria-busy={saving}
            >
              <Field
                label="Ad soyad"
                name="name"
                defaultValue={selected?.name ?? ''}
                maxLength={100}
                disabled={saving}
                required
              />

              <Field
                label="E-posta"
                name="email"
                type="email"
                defaultValue={selected?.email ?? ''}
                maxLength={254}
                disabled={saving}
                required
              />

              <label className="field">
                Rol
                <select
                  name="role"
                  defaultValue={selected?.admin ? 'admin' : 'sales'}
                  disabled={self || saving}
                >
                  <option value="admin">Yönetici</option>

                  <option value="sales">Satış çalışanı</option>
                </select>
              </label>

              {self && <small>Kendi yönetici rolünüzü kaldıramazsınız.</small>}

              {dialog.kind === 'new' &&
                (isMockMode ? (
                  <small>
                    Yalnızca geliştirme ortamı: yeni hesap ortak örnek parolayı kullanır.
                  </small>
                ) : (
                  <>
                    <Field
                      label="Parola"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      maxLength={256}
                      disabled={saving}
                      required
                    />

                    <small>{passwordMessage}</small>
                  </>
                ))}

              {error && (
                <p className="invalid" role="alert">
                  {error}
                </p>
              )}

              <Button type="submit" disabled={saving}>
                {saving ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>

              <Button type="button" variant="outline" disabled={saving} onClick={close}>
                Vazgeç
              </Button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}

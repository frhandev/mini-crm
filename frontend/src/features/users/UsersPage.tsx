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
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { accountMessages, getAccountError, runAccountMutation } from '@/lib/account-policy';
import { userService } from './mock-user-service';
import type { MemberInput } from './user-contracts';

type Dialog = { kind: 'new' } | { kind: 'edit' | 'disable'; member: Member };

export function UserList({ scenario }: { scenario: Scenario }) {
  const { user } = useAuth();
  const [members, setMembers] = useState(() => userService.getMembers(user));
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [done, setDone] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const rows = members.filter(
    (member) =>
      (!role || String(member.admin) === role) &&
      (member.name + ' ' + member.email)
        .toLocaleLowerCase('tr-TR')
        .includes(search.trim().toLocaleLowerCase('tr-TR')),
  );
  const selected = dialog && dialog.kind !== 'new' ? dialog.member : undefined;
  const self = selected?.id === user?.id;

  function open(next: Dialog) {
    setError('');
    setSuccess('');
    setDone(false);
    setDialog(next);
  }

  function perform(action: () => Member, message: string) {
    setError('');
    if (scenario === 'invalid') {
      setError('Örnek doğrulama hatası: Bilgileri kontrol edin.');
      return;
    }
    try {
      const result = runAccountMutation(scenario, action);
      if (result.status === 'saved') {
        setMembers(userService.getMembers(user));
        setSuccess(message);
      } else {
        setDone(true);
      }
      setDialog(null);
    } catch (cause) {
      setError(getAccountError(cause));
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || dialog.kind === 'disable') return;
    const data = new FormData(event.currentTarget);
    const selectedRole = self ? (selected?.admin ? 'admin' : 'sales') : data.get('role');
    if (selectedRole !== 'admin' && selectedRole !== 'sales') {
      setError(accountMessages.role);
      return;
    }
    const input: MemberInput = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      admin: selectedRole === 'admin',
    };
    perform(
      () =>
        dialog.kind === 'new'
          ? userService.createMember(user, input)
          : userService.updateMember(user, dialog.member.id, input),
      dialog.kind === 'new' ? 'Kullanıcı oluşturuldu.' : 'Kullanıcı güncellendi.',
    );
  }

  return (
    <>
      <Header
        title="Kullanıcılar"
        description="Çalışma alanındaki kullanıcıları ve rollerini yönetin."
      >
        <Button type="button" onClick={() => open({ kind: 'new' })}>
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
        </div>
        {rows.length ? (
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
                      onClick={() => open({ kind: 'edit', member })}
                    >
                      Düzenle
                    </button>
                    {member.active && member.id !== user?.id && (
                      <button type="button" onClick={() => open({ kind: 'disable', member })}>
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
          close={() => setDialog(null)}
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
                onClick={() =>
                  perform(
                    () => userService.deactivateMember(user, dialog.member.id),
                    'Kullanıcı pasifleştirildi.',
                  )
                }
              >
                Pasifleştir
              </Button>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                Vazgeç
              </Button>
            </>
          ) : (
            <form className="stack" noValidate onSubmit={submit} onChange={() => setError('')}>
              <Field
                label="Ad soyad"
                name="name"
                defaultValue={selected?.name ?? ''}
                maxLength={100}
                required
              />
              <Field
                label="E-posta"
                name="email"
                type="email"
                defaultValue={selected?.email ?? ''}
                maxLength={254}
                required
              />
              <label className="field">
                Rol
                <select
                  name="role"
                  defaultValue={selected?.admin ? 'admin' : 'sales'}
                  disabled={self}
                >
                  <option value="admin">Yönetici</option>
                  <option value="sales">Satış çalışanı</option>
                </select>
              </label>
              {self && <small>Kendi yönetici rolünüzü kaldıramazsınız.</small>}
              {dialog.kind === 'new' && (
                <small>Yalnızca geliştirme ortamı: yeni hesap ortak örnek parolayı kullanır.</small>
              )}
              {error && (
                <p className="invalid" role="alert">
                  {error}
                </p>
              )}
              <Button type="submit">Kaydet</Button>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                Vazgeç
              </Button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}

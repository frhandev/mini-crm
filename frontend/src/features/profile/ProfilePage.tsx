import { Header } from '@/components/shared/Header';
import { Panel } from '@/components/shared/Panel';
import { initials } from '@/lib/formatters';
import { useAuth } from '../auth/useAuth';

export function Profile() {
  const { user: member } = useAuth();
  if (!member) return null;
  return (
    <>
      <Header title="Profilim" description="Çalışma alanındaki güncel hesap bilgileriniz." />
      <Panel
        title="Hesap bilgileri"
        action={<span className="avatar">{initials(member.name)}</span>}
      >
        <dl className="facts">
          {[
            ['Ad soyad', member.name],
            ['E-posta', member.email],
            ['Rol', member.admin ? 'Yönetici' : 'Satış çalışanı'],
            ['Hesap', member.active ? 'Aktif' : 'Pasif'],
          ].map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="muted">Hesap bilgileri yönetici tarafından düzenlenir.</p>
      </Panel>
    </>
  );
}

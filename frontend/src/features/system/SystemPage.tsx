import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RetryButton } from '@/components/shared/ReadFeedback';
import { pageNames, type Go, type Page } from '@/app/navigation';

export function SystemPage({ page, go, retry }: { page: Page; go: Go; retry: () => void }) {
  return (
    <section className="system panel">
      <Shield aria-hidden="true" />
      <small>{page === 'forbidden' ? '403' : page === 'missing' ? '404' : '500'}</small>
      <h1>{pageNames[page]}</h1>
      <p role={page === 'error' ? 'alert' : undefined}>
        {page === 'forbidden'
          ? 'Bu alanı görüntülemek için yönetici rolü gerekir.'
          : page === 'missing'
            ? 'Aradığınız sayfaya ulaşılamadı.'
            : 'Veriler şu anda görüntülenemiyor.'}
      </p>
      <div className="actions">
        {page === 'error' && <RetryButton retry={retry} variant="default" />}
        <Button type="button" variant="outline" onClick={() => go('dashboard')}>
          Genel bakışa dön
        </Button>
      </div>
    </section>
  );
}

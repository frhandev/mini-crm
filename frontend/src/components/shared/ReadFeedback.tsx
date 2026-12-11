import { Button } from '@/components/ui/button';

export function LoadingState({ label = 'Yükleniyor' }: { label?: string }) {
  return <div role="status" aria-label={label} className="skeleton" />;
}

export function RetryButton({
  retry,
  variant = 'outline',
}: {
  retry: () => void;
  variant?: 'default' | 'outline';
}) {
  return (
    <Button type="button" variant={variant} onClick={retry}>
      Tekrar dene
    </Button>
  );
}

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="empty">
      <p role="alert">{message}</p>
      <RetryButton retry={retry} />
    </div>
  );
}

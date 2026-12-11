import { Component, type ReactNode } from 'react';
import { Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RetryButton } from './ReadFeedback';

type Props = { children: ReactNode; onRetry?: () => void };
type State = { failed: boolean };

// Render and lifecycle failures only. Requests and event handlers handle their own errors.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  retry = () => {
    this.props.onRetry?.();
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <section className="system panel">
        <Shield aria-hidden="true" />
        <h1>Beklenmeyen bir hata oluştu</h1>
        <p role="alert">Bu ekran görüntülenemedi. Lütfen tekrar deneyin.</p>
        <div className="actions">
          <RetryButton retry={this.retry} />
          <Button type="button" variant="outline" onClick={() => window.location.reload()}>
            Sayfayı yenile
          </Button>
        </div>
        <small>
          Ekran tekrar açılmazsa sayfayı yenileyebilirsiniz. Yenileme örnek verileri sıfırlar.
        </small>
      </section>
    );
  }
}

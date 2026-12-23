import { useState } from 'react';

import { EyeOff, Eye, ArrowRight } from 'lucide-react';

import { Brand } from '@/components/shared/Brand';
import { Field } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';

import type { Scenario } from '@/preview/types';

import { useAuth } from './useAuth';
import { isMockMode } from './auth-mode';

type LoginProps = {
  scenario: Scenario;
};

export function Login({ scenario }: LoginProps) {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isLoading = scenario === 'loading' || submitting;

  return (
    <main className="login">
      <div>
        <Brand />

        <h1>Tekrar hoş geldiniz</h1>

        <p>Mini CRM çalışma alanınıza giriş yapın.</p>

        <form
          onSubmit={async (event) => {
            event.preventDefault();

            setError('');

            if (scenario === 'error' || scenario === 'invalid' || isLoading) {
              return;
            }

            setSubmitting(true);

            try {
              const result = await login({
                email,
                password,
              });

              if (result.ok === false) {
                setError(result.message);
              } else {
                setPassword('');
              }
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <Field
            label="E-posta"
            type="email"
            placeholder="ad@example.com"
            required
            autoComplete="username"
            value={email}
            disabled={isLoading}
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
            }}
            error={scenario === 'invalid' ? 'Geçerli bir e-posta adresi girin.' : undefined}
          />

          <div className="password">
            <Field
              label="Parola"
              type={visible ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              disabled={isLoading}
              onChange={(event) => {
                setPassword(event.target.value);
                setError('');
              }}
              error={scenario === 'invalid' ? 'Parolanızı girin.' : undefined}
            />

            <button
              type="button"
              aria-label={visible ? 'Parolayı gizle' : 'Parolayı göster'}
              aria-pressed={visible}
              disabled={isLoading}
              onClick={() => setVisible((previous) => !previous)}
            >
              {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>

          {(error || scenario === 'error') && (
            <p role="alert" className="invalid">
              {error || 'E-posta veya parola hatalı.'}
            </p>
          )}

          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Giriş yapılıyor…' : 'Giriş yap'}

            <ArrowRight aria-hidden="true" />
          </Button>

          {isMockMode && <small>Geliştirme ortamı · Yalnızca örnek hesapları kullanın.</small>}
        </form>
      </div>
    </main>
  );
}

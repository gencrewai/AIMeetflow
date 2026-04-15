import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { LoginRequestSchema } from '@meetflow/shared-types';
import { useAuth } from '../contexts/AuthContext';
import { STRINGS } from '../constants/strings';

// FIXME(S3): extract shared <Form /> wrapper when 2nd form pattern stabilizes

type LoginFormValues = z.infer<typeof LoginRequestSchema>;

function LoginPage(): JSX.Element {
  const navigate = useNavigate();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: { email: '', password: '' },
  });

  const mutation = useMutation({
    mutationFn: async (values: LoginFormValues) => {
      await login(values.email, values.password);
    },
    onSuccess: () => {
      navigate('/meetings', { replace: true });
    },
  });

  const onSubmit = (values: LoginFormValues): void => {
    mutation.mutate(values);
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ background: 'var(--main-bg)' }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
            style={{ background: 'var(--accent)' }}
          >
            M
          </div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            {STRINGS.login.pageTitle}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            meetflow에 오신 걸 환영합니다
          </p>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl p-6"
          style={{
            background: 'var(--main-surface)',
            border: '1px solid var(--main-border)',
          }}
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.login.emailLabel}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
                style={{
                  background: 'var(--input-bg)',
                  border: `1px solid ${errors.email ? 'var(--status-failed)' : 'var(--input-border)'}`,
                  color: 'var(--text-primary)',
                }}
                onFocus={(e) => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
                {...register('email')}
              />
              {errors.email && (
                <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.login.passwordLabel}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
                style={{
                  background: 'var(--input-bg)',
                  border: `1px solid ${errors.password ? 'var(--status-failed)' : 'var(--input-border)'}`,
                  color: 'var(--text-primary)',
                }}
                onFocus={(e) => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
                {...register('password')}
              />
              {errors.password && (
                <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            {mutation.isError && (
              <div
                className="rounded-lg px-3 py-2.5 text-xs"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: 'var(--status-failed)',
                }}
              >
                {STRINGS.login.errorInvalidCredentials}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || mutation.isPending}
              className="mt-1 w-full rounded-lg py-2.5 text-sm font-medium transition-all disabled:opacity-50"
              style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
              onMouseEnter={(e) => { if (!mutation.isPending) (e.currentTarget as HTMLElement).style.background = 'var(--accent-hover)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--accent)'; }}
            >
              {mutation.isPending ? STRINGS.login.submitButtonPending : STRINGS.login.submitButton}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {STRINGS.login.noAccountPrompt}{' '}
          <Link
            to="/signup"
            className="font-medium transition-colors"
            style={{ color: 'var(--accent)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-hover)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--accent)'; }}
          >
            {STRINGS.login.createAccountLink}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;

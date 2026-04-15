import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { SignupRequestSchema } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { STRINGS } from '../constants/strings';

type SignupFormValues = z.infer<typeof SignupRequestSchema>;

function SignupPage(): JSX.Element {
  const navigate = useNavigate();
  const { setUserAfterSignup } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(SignupRequestSchema),
    defaultValues: { email: '', password: '', name: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: SignupFormValues) => api.auth.signup(values),
    onSuccess: (data) => {
      setUserAfterSignup(data.user);
      navigate('/login', { replace: true });
    },
  });

  const onSubmit = (values: SignupFormValues): void => {
    mutation.mutate(values);
  };

  const errorMessage =
    mutation.error instanceof ApiError
      ? STRINGS.signup.errorEmailTaken
      : mutation.isError
        ? STRINGS.signup.errorGeneric
        : null;

  const inputStyle = (hasError: boolean): React.CSSProperties => ({
    background: 'var(--input-bg)',
    border: `1px solid ${hasError ? 'var(--status-failed)' : 'var(--input-border)'}`,
    color: 'var(--text-primary)',
  });

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>): void => {
    (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)';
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
            {STRINGS.signup.pageTitle}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            무료로 시작하세요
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
                htmlFor="name"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.signup.nameLabel}
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
                style={inputStyle(!!errors.name)}
                onFocus={handleFocus}
                {...register('name')}
              />
              {errors.name && (
                <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {STRINGS.signup.emailLabel}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
                style={inputStyle(!!errors.email)}
                onFocus={handleFocus}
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
                {STRINGS.signup.passwordLabel}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
                style={inputStyle(!!errors.password)}
                onFocus={handleFocus}
                {...register('password')}
              />
              {errors.password && (
                <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
                  {errors.password.message}
                </p>
              )}
            </div>

            {errorMessage && (
              <div
                className="rounded-lg px-3 py-2.5 text-xs"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  border: '1px solid rgba(239,68,68,0.2)',
                  color: 'var(--status-failed)',
                }}
              >
                {errorMessage}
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
              {mutation.isPending ? STRINGS.signup.submitButtonPending : STRINGS.signup.submitButton}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {STRINGS.signup.hasAccountPrompt}{' '}
          <Link
            to="/login"
            className="font-medium transition-colors"
            style={{ color: 'var(--accent)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-hover)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--accent)'; }}
          >
            {STRINGS.signup.signInLink}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default SignupPage;

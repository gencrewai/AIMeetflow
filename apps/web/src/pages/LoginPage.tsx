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
    defaultValues: {
      email: '',
      password: '',
    },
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
    // Do NOT log raw email/password — PII via dev tools / Sentry breadcrumbs.
    // The api side already masks emails (see auth.service.ts).
    mutation.mutate(values);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6 text-center">
          {STRINGS.login.pageTitle}
        </h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {STRINGS.login.emailLabel}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
            )}
          </div>
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {STRINGS.login.passwordLabel}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>
          {mutation.isError && (
            <p className="text-sm text-red-600">{STRINGS.login.errorInvalidCredentials}</p>
          )}
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400"
          >
            {mutation.isPending ? STRINGS.login.submitButtonPending : STRINGS.login.submitButton}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">
          {STRINGS.login.noAccountPrompt}{' '}
          <Link to="/signup" className="font-medium text-slate-900 hover:underline">
            {STRINGS.login.createAccountLink}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;

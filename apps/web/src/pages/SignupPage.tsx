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
    defaultValues: {
      email: '',
      password: '',
      name: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: SignupFormValues) => api.auth.signup(values),
    onSuccess: (data) => {
      setUserAfterSignup(data.user);
      navigate('/login', { replace: true });
    },
  });

  const onSubmit = (values: SignupFormValues): void => {
    // Do NOT log raw email/password — PII via dev tools / Sentry breadcrumbs.
    mutation.mutate(values);
  };

  const errorMessage =
    mutation.error instanceof ApiError
      ? STRINGS.signup.errorEmailTaken
      : mutation.isError
        ? STRINGS.signup.errorGeneric
        : null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <h1 className="text-2xl font-semibold text-slate-900 mb-6 text-center">
          {STRINGS.signup.pageTitle}
        </h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {STRINGS.signup.nameLabel}
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              {...register('name')}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {STRINGS.signup.emailLabel}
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
              {STRINGS.signup.passwordLabel}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>
          {errorMessage && (
            <p className="text-sm text-red-600">{errorMessage}</p>
          )}
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400"
          >
            {mutation.isPending ? STRINGS.signup.submitButtonPending : STRINGS.signup.submitButton}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">
          {STRINGS.signup.hasAccountPrompt}{' '}
          <Link to="/login" className="font-medium text-slate-900 hover:underline">
            {STRINGS.signup.signInLink}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default SignupPage;

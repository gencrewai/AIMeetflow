import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminRealtimeSttConfigResponse,
  UpdateProfileRequest,
  UpdateRealtimeSttConfigRequest,
  UserProfileResponse,
} from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { AppLayout } from '../components/AppLayout';
import { queryKeys } from '../lib/queryKeys';

function SettingsPage(): JSX.Element {
  return (
    <AppLayout>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-xl px-6 py-8">
          <h1
            className="mb-6 text-lg font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            설정
          </h1>

          <ProfileSection />
          <PasswordSection />
          <AdminRealtimeSttSection />
        </div>
      </div>
    </AppLayout>
  );
}

function ProfileSection(): JSX.Element {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery<UserProfileResponse, ApiError>({
    queryKey: queryKeys.profile,
    queryFn: () => api.users.getProfile(),
  });

  const [name, setName] = useState('');
  const [initialized, setInitialized] = useState(false);

  if (profile && !initialized) {
    setName(profile.name);
    setInitialized(true);
  }

  const mutation = useMutation({
    mutationFn: (body: UpdateProfileRequest) => api.users.updateProfile(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });

  const handleSave = (e: React.FormEvent): void => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed && trimmed !== profile?.name) {
      mutation.mutate({ name: trimmed });
    }
  };

  if (isLoading) {
    return (
      <section
        className="mb-6 rounded-xl p-5"
        style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
      >
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-5 animate-pulse rounded" style={{ background: 'var(--main-surface-2)' }} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      className="mb-6 rounded-xl p-5"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <h2 className="mb-4 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        프로필 정보
      </h2>

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            이메일
          </label>
          <div
            className="rounded-lg px-3 py-2 text-sm"
            style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: '1px solid var(--input-border)' }}
          >
            {profile?.email}
          </div>
        </div>

        <div>
          <label htmlFor="settings-name" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            이름
          </label>
          <input
            id="settings-name"
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: '1px solid var(--input-border)',
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            onBlur={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border)'; }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            역할
          </label>
          <div
            className="rounded-lg px-3 py-2 text-sm"
            style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: '1px solid var(--input-border)' }}
          >
            {profile?.role === 'admin' ? '관리자' : '사용자'}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            가입일
          </label>
          <div
            className="rounded-lg px-3 py-2 text-sm"
            style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: '1px solid var(--input-border)' }}
          >
            {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('ko-KR') : '-'}
          </div>
        </div>

        {mutation.isError && (
          <p className="text-xs" style={{ color: 'var(--status-failed)' }}>
            {mutation.error instanceof ApiError ? mutation.error.message : '오류가 발생했습니다'}
          </p>
        )}

        {mutation.isSuccess && (
          <p className="text-xs" style={{ color: 'var(--status-done)' }}>
            저장되었습니다
          </p>
        )}

        <button
          type="submit"
          disabled={mutation.isPending || name.trim() === profile?.name}
          className="rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          {mutation.isPending ? '저장 중...' : '이름 변경'}
        </button>
      </form>
    </section>
  );
}

const PasswordChangeSchema = z
  .object({
    current_password: z.string().min(1, '현재 비밀번호를 입력하세요'),
    new_password: z.string().min(8, '새 비밀번호는 8자 이상이어야 합니다'),
    confirm_password: z.string().min(1, '비밀번호 확인을 입력하세요'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: '비밀번호가 일치하지 않습니다',
    path: ['confirm_password'],
  });

type PasswordChangeValues = z.infer<typeof PasswordChangeSchema>;

function PasswordSection(): JSX.Element {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordChangeValues>({
    resolver: zodResolver(PasswordChangeSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  const mutation = useMutation({
    mutationFn: (body: UpdateProfileRequest) => api.users.updateProfile(body),
    onSuccess: () => {
      reset();
    },
  });

  const onSubmit = (values: PasswordChangeValues): void => {
    mutation.mutate({
      current_password: values.current_password,
      new_password: values.new_password,
    });
  };

  return (
    <section
      className="rounded-xl p-5"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <h2 className="mb-4 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        비밀번호 변경
      </h2>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="current-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            현재 비밀번호
          </label>
          <input
            id="current-pw"
            type="password"
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: `1px solid ${errors.current_password ? 'var(--status-failed)' : 'var(--input-border)'}`,
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            autoComplete="current-password"
            {...register('current_password')}
          />
          {errors.current_password && (
            <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
              {errors.current_password.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            새 비밀번호
          </label>
          <input
            id="new-pw"
            type="password"
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: `1px solid ${errors.new_password ? 'var(--status-failed)' : 'var(--input-border)'}`,
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            autoComplete="new-password"
            {...register('new_password')}
          />
          {errors.new_password && (
            <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
              {errors.new_password.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            새 비밀번호 확인
          </label>
          <input
            id="confirm-pw"
            type="password"
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: `1px solid ${errors.confirm_password ? 'var(--status-failed)' : 'var(--input-border)'}`,
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            autoComplete="new-password"
            {...register('confirm_password')}
          />
          {errors.confirm_password && (
            <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
              {errors.confirm_password.message}
            </p>
          )}
        </div>

        {mutation.isError && (
          <p className="text-xs" style={{ color: 'var(--status-failed)' }}>
            {mutation.error instanceof ApiError ? mutation.error.message : '오류가 발생했습니다'}
          </p>
        )}

        {mutation.isSuccess && (
          <p className="text-xs" style={{ color: 'var(--status-done)' }}>
            비밀번호가 변경되었습니다
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || mutation.isPending}
          className="rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          {mutation.isPending ? '변경 중...' : '비밀번호 변경'}
        </button>
      </form>
    </section>
  );
}

function AdminRealtimeSttSection(): JSX.Element | null {
  const queryClient = useQueryClient();
  const { data: profile } = useQuery<UserProfileResponse, ApiError>({
    queryKey: ['profile'],
    queryFn: () => api.users.getProfile(),
  });
  const isAdmin = profile?.role === 'admin';

  const { data: config, isLoading, isError, error } = useQuery<AdminRealtimeSttConfigResponse, ApiError>({
    queryKey: ['admin', 'stt', 'realtime'],
    queryFn: () => api.admin.getRealtimeSttConfig(),
    enabled: isAdmin,
  });

  const mutation = useMutation({
    mutationFn: (body: UpdateRealtimeSttConfigRequest) => api.admin.updateRealtimeSttConfig(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'stt', 'realtime'] });
    },
  });

  if (!isAdmin) return null;

  return (
    <section
      className="mt-6 rounded-xl p-5"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <h2 className="mb-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        실시간 전사 모델 (관리자)
      </h2>
      <p className="mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
        저장 즉시 적용되며, 이미 열린 녹음 세션은 다음 시작부터 새 모델이 반영됩니다.
      </p>

      {isLoading && (
        <div className="h-10 animate-pulse rounded" style={{ background: 'var(--main-surface-2)' }} />
      )}

      {isError && (
        <p className="text-xs" style={{ color: 'var(--status-failed)' }}>
          설정 로드 실패: {error instanceof ApiError ? error.message : '오류가 발생했습니다'}
        </p>
      )}

      {config && (
        <>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            모델 선택
          </label>
          <select
            value={config.runtime_override_model ?? '__env_default__'}
            onChange={(e) => {
              const next = e.target.value;
              if (next !== '__env_default__' && !config.allowed_models.includes(next as AdminRealtimeSttConfigResponse['effective_model'])) {
                return;
              }
              mutation.mutate({
                model:
                  next === '__env_default__'
                    ? null
                    : (next as AdminRealtimeSttConfigResponse['effective_model']),
              });
            }}
            disabled={mutation.isPending}
            className="model-select w-full rounded-lg px-3 py-2 text-sm outline-none"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: '1px solid var(--input-border)',
            }}
          >
            <option value="__env_default__">기본값 사용 ({config.env_default_model})</option>
            {config.allowed_models.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>

          <div className="mt-3 space-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            <p>effective: {config.effective_model}</p>
            <p>source: {config.source === 'runtime_override' ? 'runtime override' : 'env default'}</p>
          </div>

          {mutation.isError && (
            <p className="mt-2 text-xs" style={{ color: 'var(--status-failed)' }}>
              저장 실패: {mutation.error instanceof ApiError ? mutation.error.message : '오류가 발생했습니다'}
            </p>
          )}
          {mutation.isPending && (
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              저장 중...
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default SettingsPage;

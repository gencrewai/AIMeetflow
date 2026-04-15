import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateProfileRequest, UserProfileResponse } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { AppLayout } from '../components/AppLayout';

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
        </div>
      </div>
    </AppLayout>
  );
}

function ProfileSection(): JSX.Element {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery<UserProfileResponse, ApiError>({
    queryKey: ['profile'],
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
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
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

function PasswordSection(): JSX.Element {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const mutation = useMutation({
    mutationFn: (body: UpdateProfileRequest) => api.users.updateProfile(body),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
  });

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (newPassword !== confirmPassword) return;
    if (!currentPassword || !newPassword) return;

    mutation.mutate({
      current_password: currentPassword,
      new_password: newPassword,
    });
  };

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  return (
    <section
      className="rounded-xl p-5"
      style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
    >
      <h2 className="mb-4 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        비밀번호 변경
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="current-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            현재 비밀번호
          </label>
          <input
            id="current-pw"
            type="password"
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: '1px solid var(--input-border)',
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            onBlur={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border)'; }}
            autoComplete="current-password"
          />
        </div>

        <div>
          <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            새 비밀번호
          </label>
          <input
            id="new-pw"
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: '1px solid var(--input-border)',
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
            onBlur={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border)'; }}
            autoComplete="new-password"
            minLength={8}
          />
        </div>

        <div>
          <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            새 비밀번호 확인
          </label>
          <input
            id="confirm-pw"
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            className="w-full rounded-lg px-3 py-2 text-sm outline-none transition-colors"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              border: mismatch ? '1px solid var(--status-failed)' : '1px solid var(--input-border)',
            }}
            onFocus={e => { (e.target as HTMLElement).style.borderColor = mismatch ? 'var(--status-failed)' : 'var(--input-border-focus)'; }}
            onBlur={e => { (e.target as HTMLElement).style.borderColor = mismatch ? 'var(--status-failed)' : 'var(--input-border)'; }}
            autoComplete="new-password"
          />
          {mismatch && (
            <p className="mt-1 text-xs" style={{ color: 'var(--status-failed)' }}>
              비밀번호가 일치하지 않습니다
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
          disabled={mutation.isPending || !currentPassword || !newPassword || mismatch}
          className="rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          {mutation.isPending ? '변경 중...' : '비밀번호 변경'}
        </button>
      </form>
    </section>
  );
}

export default SettingsPage;

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { AppLayout } from '../components/AppLayout';
import { STRINGS } from '../constants/strings';

const S = STRINGS.settings;

// ─── styles ─────────────────────────────────────────────────────────────────
const sectionStyle: React.CSSProperties = {
  background: 'var(--e1)',
  borderRadius: 'var(--radius)',
  boxShadow: 'var(--shadow-card)',
  padding: '24px',
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: '15px',
  fontWeight: 600,
  color: 'var(--text-primary)',
  marginBottom: '20px',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--text-secondary)',
  marginBottom: '6px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  fontSize: '14px',
  fontFamily: 'inherit',
  color: 'var(--text-primary)',
  background: 'var(--input-bg)',
  border: '1px solid var(--input-border)',
  borderRadius: '8px',
  outline: 'none',
  transition: 'border-color 0.15s',
};

const btnPrimaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '44px',
  padding: '0 20px',
  fontSize: '14px',
  fontWeight: 500,
  fontFamily: 'inherit',
  color: '#fff',
  background: 'var(--accent)',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  transition: 'opacity 0.12s',
};

const errorTextStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--red)',
  marginTop: '4px',
};

const successTextStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--green)',
  marginTop: '4px',
};

const infoRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '10px',
  marginBottom: '12px',
  fontSize: '13px',
};

// ─── main page ──────────────────────────────────────────────────────────────
function SettingsPage(): JSX.Element {
  const queryClient = useQueryClient();

  // ── profile query ─────────────────────────────────────────────────────────
  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.users.getProfile(),
  });

  // ── profile form state ────────────────────────────────────────────────────
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [nameSaved, setNameSaved] = useState(false);

  useEffect(() => {
    if (profileQuery.data) {
      setName(profileQuery.data.name);
    }
  }, [profileQuery.data]);

  const profileMutation = useMutation({
    mutationFn: (body: { name: string }) => api.users.updateProfile(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 3000);
    },
  });

  const handleSaveName = (): void => {
    const trimmed = name.trim();
    if (trimmed.length < 1) {
      setNameError(S.nameMinLengthError);
      return;
    }
    if (trimmed.length > 100) {
      setNameError(S.nameMaxLengthError);
      return;
    }
    setNameError('');
    profileMutation.mutate({ name: trimmed });
  };

  // ── password form state ───────────────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);

  const passwordMutation = useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api.users.updateProfile(body),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 3000);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setPasswordError(err.message);
      } else {
        setPasswordError(S.errorChangePassword);
      }
    },
  });

  const handleChangePassword = (): void => {
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError(S.passwordMinLengthError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(S.passwordMismatchError);
      return;
    }
    passwordMutation.mutate({
      current_password: currentPassword,
      new_password: newPassword,
    });
  };

  // ── derived data ──────────────────────────────────────────────────────────
  const profile = profileQuery.data;
  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('ko-KR', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : '';
  const roleLabel = profile?.role === 'admin' ? S.roleAdmin : S.roleUser;

  return (
    <AppLayout>
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div style={{ padding: '28px 36px 0', flexShrink: 0 }}>
          <h1 style={{
            fontSize: '22px', fontWeight: 600, letterSpacing: '-0.04em',
            color: 'var(--text-primary)', margin: 0,
          }}>
            {S.pageTitle}
          </h1>
        </div>

        {/* Content */}
        <div style={{
          flex: 1, overflowY: 'auto' as const,
          padding: '28px 36px 40px',
          scrollbarWidth: 'thin' as const,
          scrollbarColor: 'var(--border-subtle, var(--main-border)) transparent',
        }}>
          <div style={{ maxWidth: '560px', display: 'flex', flexDirection: 'column' as const, gap: '20px' }}>

            {/* Loading skeleton */}
            {profileQuery.isLoading && (
              <div style={sectionStyle}>
                <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column' as const, gap: '16px' }}>
                  <div style={{ height: '16px', width: '120px', borderRadius: '4px', background: 'var(--e2)' }} />
                  <div style={{ height: '44px', borderRadius: '8px', background: 'var(--e2)' }} />
                  <div style={{ height: '44px', borderRadius: '8px', background: 'var(--e2)' }} />
                </div>
              </div>
            )}

            {/* Error state */}
            {profileQuery.isError && (
              <div style={{
                background: 'var(--red-subtle)', borderRadius: '12px',
                padding: '16px 18px', fontSize: '13px', color: 'var(--red)',
              }}>
                {S.errorLoadProfile}
              </div>
            )}

            {/* Profile section */}
            {profile && (
              <div style={sectionStyle}>
                <h2 style={sectionTitleStyle}>{S.profileSection}</h2>

                {/* Name */}
                <div style={{ marginBottom: '16px' }}>
                  <label htmlFor="settings-name" style={labelStyle}>{S.nameLabel}</label>
                  <input
                    id="settings-name"
                    type="text"
                    value={name}
                    onChange={(e) => { setName(e.target.value); setNameError(''); setNameSaved(false); }}
                    placeholder={S.namePlaceholder}
                    style={inputStyle}
                    onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
                    onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--input-border)'; }}
                  />
                  {nameError && <p style={errorTextStyle}>{nameError}</p>}
                </div>

                {/* Email (read-only) */}
                <div style={{ marginBottom: '20px' }}>
                  <label htmlFor="settings-email" style={labelStyle}>{S.emailLabel}</label>
                  <input
                    id="settings-email"
                    type="email"
                    value={profile.email}
                    readOnly
                    style={{
                      ...inputStyle,
                      background: 'var(--e2)',
                      color: 'var(--text-muted)',
                      cursor: 'not-allowed',
                    }}
                  />
                </div>

                {/* Save button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={handleSaveName}
                    disabled={profileMutation.isPending || name.trim() === profile.name}
                    style={{
                      ...btnPrimaryStyle,
                      opacity: (profileMutation.isPending || name.trim() === profile.name) ? 0.5 : 1,
                    }}
                  >
                    {profileMutation.isPending ? S.savingButton : S.saveButton}
                  </button>
                  {nameSaved && <span style={successTextStyle}>{S.savedMessage}</span>}
                  {profileMutation.isError && (
                    <span style={errorTextStyle}>{S.errorUpdateProfile}</span>
                  )}
                </div>
              </div>
            )}

            {/* Password section */}
            {profile && (
              <div style={sectionStyle}>
                <h2 style={sectionTitleStyle}>{S.passwordSection}</h2>

                <div style={{ marginBottom: '16px' }}>
                  <label htmlFor="settings-current-pw" style={labelStyle}>{S.currentPasswordLabel}</label>
                  <input
                    id="settings-current-pw"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => { setCurrentPassword(e.target.value); setPasswordError(''); }}
                    style={inputStyle}
                    autoComplete="current-password"
                    onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
                    onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--input-border)'; }}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label htmlFor="settings-new-pw" style={labelStyle}>{S.newPasswordLabel}</label>
                  <input
                    id="settings-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setPasswordError(''); }}
                    style={inputStyle}
                    autoComplete="new-password"
                    onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
                    onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--input-border)'; }}
                  />
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <label htmlFor="settings-confirm-pw" style={labelStyle}>{S.confirmPasswordLabel}</label>
                  <input
                    id="settings-confirm-pw"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError(''); }}
                    style={inputStyle}
                    autoComplete="new-password"
                    onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
                    onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = 'var(--input-border)'; }}
                  />
                  {passwordError && <p style={errorTextStyle}>{passwordError}</p>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={handleChangePassword}
                    disabled={passwordMutation.isPending || !currentPassword || !newPassword || !confirmPassword}
                    style={{
                      ...btnPrimaryStyle,
                      opacity: (passwordMutation.isPending || !currentPassword || !newPassword || !confirmPassword) ? 0.5 : 1,
                    }}
                  >
                    {passwordMutation.isPending ? S.changingPasswordButton : S.changePasswordButton}
                  </button>
                  {passwordSaved && <span style={successTextStyle}>{S.passwordChangedMessage}</span>}
                </div>
              </div>
            )}

            {/* Account info section */}
            {profile && (
              <div style={sectionStyle}>
                <h2 style={sectionTitleStyle}>{S.accountSection}</h2>
                <div style={infoRowStyle}>
                  <span style={{ color: 'var(--text-muted)', minWidth: '60px', flexShrink: 0 }}>
                    {S.joinedLabel}
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{joinedDate}</span>
                </div>
                <div style={infoRowStyle}>
                  <span style={{ color: 'var(--text-muted)', minWidth: '60px', flexShrink: 0 }}>
                    {S.roleLabel}
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{roleLabel}</span>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </AppLayout>
  );
}

export default SettingsPage;

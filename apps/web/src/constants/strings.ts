/**
 * STRINGS — centralised UI text constants.
 *
 * All human-visible text in page components must be referenced from here rather
 * than inlined. This keeps copy in one place, simplifies future i18n migration,
 * and satisfies the 02-code "hardcoded UI text" ban.
 */

export const STRINGS = {
  app: {
    name: 'meetflow'
  },

  login: {
    pageTitle: 'Sign in to meetflow',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    submitButton: 'Sign in',
    submitButtonPending: 'Signing in...',
    errorInvalidCredentials: 'Invalid email or password.',
    noAccountPrompt: 'No account?',
    createAccountLink: 'Create one'
  },

  meetings: {
    pageTitle: 'Meetings',
    signOutButton: 'Sign out',
    newMeetingTitleLabel: 'New meeting title',
    newMeetingTitlePlaceholder: 'Weekly sync',
    languageLabel: 'Language',
    languageKorean: 'Korean',
    languageEnglish: 'English',
    createButton: 'Create',
    createButtonPending: 'Creating...',
    errorCreateFailed: 'Failed to create meeting.',
    loadingMeetings: 'Loading meetings...',
    errorLoadFailed: 'Failed to load meetings.',
    emptyStateHeading: 'No meetings yet',
    emptyStateSubtext: 'Create one above to get started.',
    deleteButton: 'Delete'
  },

  meetingDetail: {
    backLink: '← Back to meetings',
    loading: 'Loading…',
    errorLoadFailed: 'Failed to load meeting.',
    uploadSectionHeading: 'Upload audio',
    uploadAndTranscribeButton: 'Upload & transcribe',
    errorNotAuthenticated: 'not authenticated',
    errorSseClosed: 'SSE connection closed',
    phaseLabel: 'Phase:',
    missingId: 'missing meeting id'
  },

  signup: {
    pageTitle: 'Create your meetflow account',
    nameLabel: 'Name',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    submitButton: 'Create account',
    submitButtonPending: 'Creating account...',
    errorEmailTaken: 'Could not create account. Please try a different email.',
    errorGeneric: 'Could not create account.',
    hasAccountPrompt: 'Already have an account?',
    signInLink: 'Sign in'
  },

  settings: {
    pageTitle: '설정',
    profileSection: '프로필 정보',
    nameLabel: '이름',
    namePlaceholder: '이름을 입력하세요',
    emailLabel: '이메일',
    saveButton: '저장',
    savingButton: '저장 중...',
    savedMessage: '저장되었습니다',
    passwordSection: '비밀번호 변경',
    currentPasswordLabel: '현재 비밀번호',
    newPasswordLabel: '새 비밀번호',
    confirmPasswordLabel: '새 비밀번호 확인',
    changePasswordButton: '비밀번호 변경',
    changingPasswordButton: '변경 중...',
    passwordChangedMessage: '비밀번호가 변경되었습니다',
    passwordMismatchError: '새 비밀번호가 일치하지 않습니다',
    passwordMinLengthError: '비밀번호는 8자 이상이어야 합니다',
    nameMinLengthError: '이름은 1자 이상이어야 합니다',
    nameMaxLengthError: '이름은 100자 이내여야 합니다',
    accountSection: '계정 정보',
    joinedLabel: '가입일',
    roleLabel: '역할',
    roleAdmin: '관리자',
    roleUser: '사용자',
    errorLoadProfile: '프로필을 불러오지 못했습니다',
    errorUpdateProfile: '프로필 업데이트에 실패했습니다',
    errorChangePassword: '비밀번호 변경에 실패했습니다'
  }
} as const

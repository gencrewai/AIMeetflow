// UI text constants — single source of truth for user-facing strings.
// 02-code Hard Bans: pages must not hardcode UI text.
// When the app needs i18n, this file becomes the keys for the translation map.

export const STRINGS = {
  app: {
    name: 'meetflow'
  },
  auth: {
    signInTitle: 'Sign in to meetflow',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in...',
    invalidCredentials: 'Invalid email or password.',
    noAccount: 'No account?',
    createOne: 'Create one',
    signOut: 'Sign out'
  },
  meetings: {
    title: 'Meetings',
    newTitleLabel: 'New meeting title',
    newTitlePlaceholder: 'Weekly sync',
    languageLabel: 'Language',
    languageKo: 'Korean',
    languageEn: 'English',
    create: 'Create',
    creating: 'Creating...',
    createFailed: 'Failed to create meeting.',
    loading: 'Loading meetings...',
    loadFailed: 'Failed to load meetings.',
    emptyHeadline: 'No meetings yet',
    emptyHint: 'Create one above to get started.',
    delete: 'Delete'
  }
} as const

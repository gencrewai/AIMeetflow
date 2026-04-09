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
  }
} as const

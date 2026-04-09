import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import type {
  CreateMeetingRequest,
  MeetingLanguage,
  MeetingResponse,
} from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { STRINGS } from '../constants/strings';

const MEETINGS_QUERY_KEY = ['meetings'] as const;

function MeetingsPage(): JSX.Element {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<MeetingLanguage>('ko');

  const meetingsQuery = useQuery<MeetingResponse[], ApiError>({
    queryKey: MEETINGS_QUERY_KEY,
    queryFn: () => api.meetings.list(),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateMeetingRequest) => api.meetings.create(input),
    onSuccess: () => {
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.meetings.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
    },
  });

  const handleCreate = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    createMutation.mutate({ title: trimmed, language });
  };

  const handleSignOut = async (): Promise<void> => {
    await logout();
    navigate('/login', { replace: true });
  };

  const meetings = meetingsQuery.data ?? [];

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-slate-900">{STRINGS.meetings.pageTitle}</h1>
          <button
            type="button"
            onClick={() => {
              void handleSignOut();
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {STRINGS.meetings.signOutButton}
          </button>
        </header>

        <form
          onSubmit={handleCreate}
          className="mb-6 rounded-md border border-slate-200 bg-white p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="title"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                {STRINGS.meetings.newMeetingTitleLabel}
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={STRINGS.meetings.newMeetingTitlePlaceholder}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              />
            </div>
            <div>
              <label
                htmlFor="language"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                {STRINGS.meetings.languageLabel}
              </label>
              <select
                id="language"
                value={language}
                onChange={(event) => setLanguage(event.target.value as MeetingLanguage)}
                className="rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
              >
                <option value="ko">{STRINGS.meetings.languageKorean}</option>
                <option value="en">{STRINGS.meetings.languageEnglish}</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={createMutation.isPending || !title.trim()}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400"
            >
              {createMutation.isPending
                ? STRINGS.meetings.createButtonPending
                : STRINGS.meetings.createButton}
            </button>
          </div>
          {createMutation.isError && (
            <p className="mt-2 text-sm text-red-600">{STRINGS.meetings.errorCreateFailed}</p>
          )}
        </form>

        {meetingsQuery.isLoading && (
          <p className="text-sm text-slate-600">{STRINGS.meetings.loadingMeetings}</p>
        )}

        {meetingsQuery.isError && (
          <p className="text-sm text-red-600">{STRINGS.meetings.errorLoadFailed}</p>
        )}

        {!meetingsQuery.isLoading && !meetingsQuery.isError && meetings.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base text-slate-700">{STRINGS.meetings.emptyStateHeading}</p>
            <p className="mt-2 text-sm text-slate-500">
              {STRINGS.meetings.emptyStateSubtext}
            </p>
          </div>
        )}

        {meetings.length > 0 && (
          <ul className="space-y-2">
            {meetings.map((meeting) => (
              <li
                key={meeting.id}
                className="flex items-center justify-between rounded-md border border-slate-200 bg-white p-4 text-slate-900"
              >
                <Link to={`/meetings/${meeting.id}`} className="flex-1">
                  <p className="font-medium hover:text-slate-700">{meeting.title}</p>
                  <p className="text-xs text-slate-500">
                    {meeting.language.toUpperCase()} · {meeting.status}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(meeting.id)}
                  disabled={deleteMutation.isPending}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  {STRINGS.meetings.deleteButton}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default MeetingsPage;

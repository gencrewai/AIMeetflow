import { useQuery } from '@tanstack/react-query';

interface MeetingSummary {
  id: string;
  title: string;
}

async function fetchMeetings(): Promise<MeetingSummary[]> {
  // FIXME(S2): wire to GET /meetings via api client
  return [];
}

function MeetingsPage(): JSX.Element {
  const { data, isLoading, isError } = useQuery<MeetingSummary[]>({
    queryKey: ['meetings'],
    queryFn: fetchMeetings,
  });

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-slate-900">Meetings</h1>
        </header>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading meetings...</p>
        )}

        {isError && (
          <p className="text-sm text-red-600">Failed to load meetings.</p>
        )}

        {!isLoading && !isError && (data?.length ?? 0) === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base text-slate-700">No meetings yet</p>
            <p className="mt-2 text-sm text-slate-500">
              Upload a recording to get started.
            </p>
          </div>
        )}

        {!isLoading && !isError && (data?.length ?? 0) > 0 && (
          <ul className="space-y-2">
            {data?.map((meeting) => (
              <li
                key={meeting.id}
                className="rounded-md border border-slate-200 bg-white p-4 text-slate-900"
              >
                {meeting.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default MeetingsPage;

import { AppLayout } from '../components/AppLayout';

function MeetingsPage(): JSX.Element {
  return (
    <AppLayout>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8">
        {/* Empty state illustration */}
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{ background: 'var(--accent-subtle)' }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6l-4 4-4-4H5a2 2 0 0 1-2-2V5Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              style={{ color: 'var(--accent)' }}
            />
          </svg>
        </div>

        <div className="text-center">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            미팅을 선택하거나 새로 만드세요
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            왼쪽 사이드바에서 미팅을 선택하거나 <br />
            <span style={{ color: 'var(--accent)' }}>+ 새 미팅</span> 버튼으로 시작하세요
          </p>
        </div>

        <div
          className="mt-2 rounded-lg px-4 py-2.5 text-xs"
          style={{
            background: 'var(--main-surface)',
            border: '1px solid var(--main-border)',
            color: 'var(--text-muted)',
          }}
        >
          회의를 녹음하거나 오디오 파일을 업로드하면 자동으로 전사됩니다
        </div>
      </div>
    </AppLayout>
  );
}

export default MeetingsPage;

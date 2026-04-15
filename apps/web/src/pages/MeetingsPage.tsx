import { useState } from 'react';
import { AppLayout } from '../components/AppLayout';
import { UploadDialog } from '../components/UploadDialog';

function MeetingsPage(): JSX.Element {
  const [showUpload, setShowUpload] = useState(false);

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
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-hi)' }}>
            새 회의를 시작하세요
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-mid)' }}>
            오디오 파일을 업로드하면 전사 후 회의록이 작성됩니다.
            <br />
            여러 파일을 한 회의에 함께 올릴 수 있습니다.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUpload(true)}
          className="mt-2 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          style={{
            background: 'var(--accent)',
            color: '#fff',
            boxShadow: '0 0 0 4px var(--accent-glow)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
          새 회의 — 업로드
        </button>

        <div
          className="mt-2 rounded-lg px-4 py-2.5 text-xs"
          style={{
            background: 'var(--e2)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-mid)',
          }}
        >
          왼쪽 사이드바에서 기존 회의를 선택할 수도 있습니다
        </div>
      </div>

      <UploadDialog open={showUpload} onClose={() => setShowUpload(false)} />
    </AppLayout>
  );
}

export default MeetingsPage;

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SearchType } from '@meetflow/shared-types';
import { useSearch } from '../hooks/useSearch';
import { AppLayout } from '../components/AppLayout';

const TYPE_OPTIONS: { value: SearchType; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'meetings', label: '미팅' },
  { value: 'transcripts', label: '전사' },
  { value: 'summaries', label: '회의록' },
];

const TYPE_LABEL: Record<string, string> = {
  meeting: '미팅',
  transcript: '전사',
  summary: '회의록',
};

function SearchPage(): JSX.Element {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<SearchType>('all');
  const [page, setPage] = useState(1);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const { data, isLoading, isFetching } = useSearch({
    q: query,
    type,
    page,
    limit: 20,
  });

  // Debounce input
  const handleChange = useCallback((value: string) => {
    setInput(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setQuery(value.trim());
      setPage(1);
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const totalPages = data ? Math.ceil(data.total / data.limit) : 0;

  return (
    <AppLayout>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-6 py-8">
          <h1 className="mb-6 text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            검색
          </h1>

          {/* Search input */}
          <div className="relative mb-4">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              style={{ color: 'var(--text-muted)' }}
            >
              <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.25" />
              <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={input}
              onChange={e => handleChange(e.target.value)}
              placeholder="미팅, 전사, 회의록 검색..."
              className="w-full rounded-lg py-2.5 pl-9 pr-3 text-sm outline-none transition-colors"
              style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--input-border)',
                color: 'var(--text-primary)',
              }}
              onFocus={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border-focus)'; }}
              onBlur={e => { (e.target as HTMLElement).style.borderColor = 'var(--input-border)'; }}
              autoFocus
            />
            {isFetching && (
              <svg
                className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                style={{ color: 'var(--text-muted)' }}
              >
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeOpacity="0.2" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </div>

          {/* Type filter */}
          <div className="mb-6 flex gap-1.5">
            {TYPE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => { setType(opt.value); setPage(1); }}
                className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  background: type === opt.value ? 'var(--accent)' : 'var(--main-surface)',
                  color: type === opt.value ? 'var(--on-accent)' : 'var(--text-secondary)',
                  border: type === opt.value ? 'none' : '1px solid var(--main-border)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Results */}
          {isLoading && query && (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-lg"
                  style={{ background: 'var(--main-surface)' }}
                />
              ))}
            </div>
          )}

          {!query && (
            <div className="py-16 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                검색어를 입력하세요
              </p>
            </div>
          )}

          {query && !isLoading && data && data.items.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                &ldquo;{query}&rdquo;에 대한 검색 결과가 없습니다
              </p>
            </div>
          )}

          {data && data.items.length > 0 && (
            <>
              <p className="mb-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                {data.total}건의 결과
              </p>
              <div className="space-y-2">
                {data.items.map(item => (
                  <Link
                    key={`${item.type}-${item.id}`}
                    to={`/meetings/${item.meeting_id}`}
                    className="block rounded-lg p-4 transition-colors"
                    style={{ background: 'var(--main-surface)', border: '1px solid var(--main-border)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--main-border)'; }}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        {TYPE_LABEL[item.type] ?? item.type}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {item.meeting_title}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {item.snippet}
                    </p>
                  </Link>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                    className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-30"
                    style={{ background: 'var(--main-surface)', color: 'var(--text-secondary)', border: '1px solid var(--main-border)' }}
                  >
                    이전
                  </button>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                    className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-30"
                    style={{ background: 'var(--main-surface)', color: 'var(--text-secondary)', border: '1px solid var(--main-border)' }}
                  >
                    다음
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

export default SearchPage;

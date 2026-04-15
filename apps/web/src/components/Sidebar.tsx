import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeetingResponse } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

const MEETINGS_QUERY_KEY = ['meetings'] as const;

const STATUS_DOT: Record<string, { color: string; pulse: boolean }> = {
  draft: { color: 'var(--text-muted)', pulse: false },
  recording: { color: 'var(--accent)', pulse: true },
  uploaded: { color: 'var(--amber)', pulse: false },
  processing: { color: 'var(--accent)', pulse: true },
  ready: { color: 'var(--green)', pulse: false },
  failed: { color: 'var(--red)', pulse: false },
};
const STATUS_DOT_FALLBACK = { color: 'var(--text-muted)', pulse: false };

// ---------- icons ----------
function MeetingIcon({ active }: { active: boolean }): JSX.Element {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"
      style={{ color: active ? 'var(--accent)' : 'var(--text-muted)', flexShrink: 0 }}>
      <path d="M2 3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-2 2-2-2H3a1 1 0 0 1-1-1V3Z"
        stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
        stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function LogoutIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M11 11l3-3-3-3M14 8H6"
        stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PencilIcon(): JSX.Element {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M11.5 2.5a2.121 2.121 0 0 1 3 3L5 15H2v-3L11.5 2.5Z"
        stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}

function TrashIcon(): JSX.Element {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 4h12M5 4V2h6v2M6 7v5M10 7v5M3 4l1 10h8l1-10"
        stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Collapse toggle — two icons (expand / collapse) rendered next to the logo.
// Uses CSS `.sidebar-proto.collapsed .collapsible` to hide labels + expand btn,
// while the compact toggle overlays at the top when collapsed.
function CollapseIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M5 1v12" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M3 5l-2 2 2 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function ExpandIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M5 1v12" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M8 5l2 2-2 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// ---------- inline edit row ----------
function MeetingRow({
  meeting,
  isActive,
  collapsed,
  onDelete,
  onRename,
}: {
  meeting: MeetingResponse;
  isActive: boolean;
  collapsed: boolean;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
}): JSX.Element {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(meeting.title);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = (e: React.MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    setDraft(meeting.title);
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commitEdit = (): void => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== meeting.title) {
      onRename(meeting.id, trimmed);
    }
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') commitEdit();
    if (e.key === 'Escape') setEditing(false);
  };

  return (
    <li className="group relative flex items-center">
      {editing ? (
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          autoFocus
          className="flex-1 rounded-md px-3 py-1.5 text-xs outline-none"
          style={{
            background: 'var(--sidebar-item-active)',
            border: '1px solid var(--accent)',
            color: 'var(--text-primary)',
          }}
        />
      ) : (
        <Link
          to={`/meetings/${meeting.id}`}
          title={meeting.title}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors"
          style={{
            background: isActive ? 'var(--sidebar-item-active)' : 'transparent',
            color: isActive ? 'var(--sidebar-text-active)' : 'var(--sidebar-text)',
          }}
          onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--sidebar-item-hover)'; }}
          onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
        >
          <MeetingIcon active={isActive} />
          <span className="collapsible flex-1 truncate">{meeting.title}</span>
          {(() => {
            const dot = STATUS_DOT[meeting.status] ?? STATUS_DOT_FALLBACK;
            return (
              <span
                className="collapsible h-1.5 w-1.5 flex-shrink-0 rounded-full"
                style={{
                  background: dot.color,
                  animation: dot.pulse ? 'pulse-live 1.4s infinite' : undefined,
                }}
              />
            );
          })()}
        </Link>
      )}

      {/* action buttons — visible on hover, hidden when collapsed */}
      {!editing && !collapsed && (
        <div
          className="absolute right-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
          style={{ background: isActive ? 'var(--sidebar-item-active)' : 'var(--sidebar-bg)' }}
        >
          <button
            type="button"
            onClick={startEdit}
            className="rounded p-1 transition-colors"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
            title="이름 변경"
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); onDelete(meeting.id); }}
            className="rounded p-1 transition-colors"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--status-failed)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
            title="삭제"
          >
            <TrashIcon />
          </button>
        </div>
      )}
    </li>
  );
}

// ---------- main Sidebar ----------
export function Sidebar(): JSX.Element {
  const navigate = useNavigate();
  const { id: activeMeetingId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();

  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(false);

  const createMutation = useMutation({
    mutationFn: () => api.meetings.create({ title: '제목 없는 회의', language: 'ko' }),
    onSuccess: (meeting) => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      navigate(`/meetings/${meeting.id}`);
    },
  });

  const meetingsQuery = useQuery<MeetingResponse[], ApiError>({
    queryKey: MEETINGS_QUERY_KEY,
    queryFn: () => api.meetings.list(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.meetings.remove(id),
    onSuccess: (_data, deletedId) => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      if (activeMeetingId === deletedId) navigate('/meetings');
    },
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title: t }: { id: string; title: string }) =>
      api.meetings.update(id, { title: t }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
    },
  });

  const handleSignOut = async (): Promise<void> => {
    await logout();
    navigate('/login', { replace: true });
  };

  const meetings = meetingsQuery.data ?? [];
  const filtered = search.trim()
    ? meetings.filter((m) => m.title.toLowerCase().includes(search.toLowerCase()))
    : meetings;

  const initials = user?.name
    ? user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  return (
    <aside className={`sidebar-proto${collapsed ? ' collapsed' : ''}`}>
      {/* Logo row + collapse/expand toggles */}
      <div
        className="flex items-center gap-2 px-3"
        style={{
          height: 52,
          borderBottom: '1px solid var(--sidebar-border)',
          flexShrink: 0,
          position: 'relative',
        }}
      >
        <div
          className="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold text-white flex-shrink-0"
          style={{ background: 'var(--accent)' }}
        >
          M
        </div>
        <span
          className="collapsible flex-1 truncate text-sm font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          meetflow
        </span>

        {/* theme toggle — hidden when collapsed */}
        <button
          type="button"
          onClick={toggleTheme}
          className="collapsible rounded-md p-1.5 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
          title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>

        {/* collapse button (expanded state) */}
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="collapsible rounded-md p-1.5 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
          title="사이드바 접기"
        >
          <CollapseIcon />
        </button>

        {/* expand button (collapsed state) — overlay at left */}
        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md p-1.5 transition-colors"
            style={{
              color: 'var(--text-muted)',
              background: 'var(--e2)',
            }}
            title="사이드바 열기"
          >
            <ExpandIcon />
          </button>
        )}
      </div>

      {/* New meeting */}
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50"
          style={{
            background: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
          title="새 회의"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
          <span className="collapsible truncate">
            {createMutation.isPending ? '생성 중…' : '새 회의'}
          </span>
        </button>
      </div>

      {/* Search — hidden when collapsed */}
      {!collapsed && (
        <div className="px-3 pb-1.5">
          <div className="relative">
            <svg className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" width="11" height="11"
              viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
              <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.25" />
              <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="검색..."
              className="w-full rounded-md py-1.5 pl-7 pr-3 text-xs outline-none"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>
      )}

      {/* Section label */}
      <div className="collapsible px-3 pb-1 pt-1">
        <span
          className="text-[10px] font-medium uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          미팅 목록
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {meetingsQuery.isLoading && (
          <div className="space-y-1 px-1 py-1">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-7 animate-pulse rounded-md" style={{ background: 'var(--sidebar-item-hover)' }} />
            ))}
          </div>
        )}
        {!meetingsQuery.isLoading && filtered.length === 0 && !collapsed && (
          <p className="px-3 py-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {search ? '검색 결과 없음' : '미팅이 없습니다'}
          </p>
        )}
        <ul className="space-y-0.5">
          {filtered.map((meeting) => (
            <MeetingRow
              key={meeting.id}
              meeting={meeting}
              isActive={meeting.id === activeMeetingId}
              collapsed={collapsed}
              onDelete={(id) => deleteMutation.mutate(id)}
              onRename={(id, t) => renameMutation.mutate({ id, title: t })}
            />
          ))}
        </ul>
      </nav>

      {/* Navigation links */}
      <div className="px-3 pb-1.5 space-y-0.5">
        <Link
          to="/search"
          title="검색"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors"
          style={{ color: 'var(--sidebar-text)' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--sidebar-item-hover)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
            <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.25" />
            <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
          <span className="collapsible">검색</span>
        </Link>
        <Link
          to="/settings"
          title="설정"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors"
          style={{ color: 'var(--sidebar-text)' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--sidebar-item-hover)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
            <path d="M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" stroke="currentColor" strokeWidth="1.25" />
            <path d="M13.5 8a5.5 5.5 0 0 1-.3 1.8l1.3.7-1 1.7-1.3-.8a5.6 5.6 0 0 1-1.5 1l.2 1.5h-2l.2-1.5a5.6 5.6 0 0 1-1.5-1l-1.3.8-1-1.7 1.3-.7A5.5 5.5 0 0 1 5 8c0-.6.1-1.2.3-1.8l-1.3-.7 1-1.7 1.3.8a5.6 5.6 0 0 1 1.5-1L7.6 2h2l-.2 1.5a5.6 5.6 0 0 1 1.5 1l1.3-.8 1 1.7-1.3.7c.2.6.3 1.2.3 1.8Z"
              stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
          </svg>
          <span className="collapsible">설정</span>
        </Link>
      </div>

      {/* User footer */}
      <div className="flex items-center gap-2 px-3 py-3" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          style={{ background: 'var(--sidebar-item-active)', color: 'var(--accent)' }}>
          {initials}
        </div>
        <span className="collapsible flex-1 truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
          {user?.name ?? user?.email ?? '사용자'}
        </span>
        <button
          type="button"
          onClick={() => { void handleSignOut(); }}
          className="collapsible flex-shrink-0 rounded p-1 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          title="로그아웃"
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
        >
          <LogoutIcon />
        </button>
      </div>
    </aside>
  );
}

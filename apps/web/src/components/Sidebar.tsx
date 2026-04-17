import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeetingResponse } from '@meetflow/shared-types';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { queryKeys } from '../lib/queryKeys';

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
      ) : (() => {
        const dot = STATUS_DOT[meeting.status] ?? STATUS_DOT_FALLBACK;
        return (
          <Link
            to={`/meetings/${meeting.id}`}
            title={meeting.title}
            className="flex min-w-0 flex-1 items-center gap-[9px] overflow-hidden whitespace-nowrap transition-colors"
            style={{
              padding: '6px 8px',
              borderRadius: 9,
              background: isActive ? 'var(--e3)' : 'transparent',
              color: isActive ? 'var(--text-hi)' : 'var(--text-mid)',
              textDecoration: 'none',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--e2)'; }}
            onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            <span
              className="flex-shrink-0 rounded-full"
              style={{
                width: 6,
                height: 6,
                background: dot.color,
                animation: dot.pulse ? 'pulse-live 1.4s infinite' : undefined,
              }}
            />
            <span
              className="collapsible flex-1 truncate"
              style={{ fontSize: '12.5px', lineHeight: 1.4 }}
            >
              {meeting.title}
            </span>
          </Link>
        );
      })()}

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

// ---------- NavItem (top nav row — 미팅/검색/설정) ----------
function NavItem({
  to, title, active, icon, label,
}: {
  to: string;
  title: string;
  active: boolean;
  icon: JSX.Element;
  label: string;
}): JSX.Element {
  return (
    <Link
      to={to}
      title={title}
      className="flex items-center overflow-hidden whitespace-nowrap transition-colors"
      style={{
        gap: 10,
        height: 34,
        padding: '0 8px',
        borderRadius: 9,
        background: active ? 'var(--accent-subtle)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-lo)',
        textDecoration: 'none',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        if (!active) {
          const el = e.currentTarget as HTMLElement;
          el.style.background = 'var(--e2)';
          el.style.color = 'var(--text-mid)';
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          const el = e.currentTarget as HTMLElement;
          el.style.background = 'transparent';
          el.style.color = 'var(--text-lo)';
        }
      }}
    >
      <span className="flex items-center justify-center flex-shrink-0" style={{ width: 20, height: 20 }}>
        {icon}
      </span>
      <span
        className="collapsible flex-1 truncate"
        style={{ fontSize: 13, fontWeight: 500 }}
      >
        {label}
      </span>
    </Link>
  );
}

// ---------- main Sidebar ----------
export function Sidebar(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: activeMeetingId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);

  const createMutation = useMutation({
    mutationFn: () => api.meetings.create({ title: '제목 없는 회의', language: 'ko' }),
    onSuccess: (meeting) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all });
      navigate(`/meetings/${meeting.id}`);
    },
  });

  const meetingsQuery = useQuery<MeetingResponse[], ApiError>({
    queryKey: queryKeys.meetings.all,
    queryFn: () => api.meetings.list(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.meetings.remove(id),
    onSuccess: (_data, deletedId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all });
      if (activeMeetingId === deletedId) navigate('/meetings');
    },
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title: t }: { id: string; title: string }) =>
      api.meetings.update(id, { title: t }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all });
    },
  });

  const handleSignOut = async (): Promise<void> => {
    await logout();
    navigate('/login', { replace: true });
  };

  const meetings = meetingsQuery.data ?? [];

  const initials = user?.name
    ? user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const path = location.pathname;
  const isMeetingsActive = path === '/' || path.startsWith('/meetings');
  const isSearchActive = path.startsWith('/search');
  const isSettingsActive = path.startsWith('/settings');

  return (
    <aside
      className={`sidebar-proto${collapsed ? ' collapsed' : ''}`}
      style={{ padding: '12px 10px' }}
    >
      {/* 1. Logo row — symbol + text + collapse toggle */}
      <div
        className="flex items-center"
        style={{ height: 36, padding: '0 4px', marginBottom: 8, gap: 8, flexShrink: 0 }}
      >
        {/* logo symbol — accent M box */}
        <div
          className="flex items-center justify-center flex-shrink-0 rounded-lg text-[11px] font-bold"
          style={{ width: 24, height: 24, background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          M
        </div>

        <span
          className="collapsible flex-1 truncate"
          style={{
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            color: 'var(--text-hi)',
          }}
        >
          meetflow
        </span>

        {/* collapse button (expanded state only) */}
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="collapsible rounded-md transition-colors flex items-center justify-center flex-shrink-0"
          style={{
            width: 24, height: 24, borderRadius: 7,
            color: 'var(--text-lo)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'var(--e3)';
            el.style.color = 'var(--text-mid)';
          }}
          onMouseLeave={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'transparent';
            el.style.color = 'var(--text-lo)';
          }}
          title="사이드바 접기"
        >
          <CollapseIcon />
        </button>
      </div>

      {/* 2. Top nav — 미팅 / 검색 / 설정 */}
      <NavItem
        to="/meetings"
        title="미팅"
        active={isMeetingsActive}
        label="미팅"
        icon={
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-2 2-2-2H3a1 1 0 0 1-1-1V3Z"
              stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
        }
      />
      <NavItem
        to="/search"
        title="검색"
        active={isSearchActive}
        label="검색"
        icon={
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        }
      />
      <NavItem
        to="/settings"
        title="설정"
        active={isSettingsActive}
        label="설정"
        icon={
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.42 1.42M11.53 11.53l1.42 1.42M3.05 12.95l1.42-1.42M11.53 4.47l1.42-1.42"
              stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        }
      />

      {/* 2b. Expand button — below nav icons, only in collapsed state */}
      {collapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center justify-center rounded-[9px] transition-colors"
          style={{
            width: 36, height: 34, flexShrink: 0,
            color: 'var(--text-lo)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            marginTop: 4,
          }}
          onMouseEnter={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'var(--e2)';
            el.style.color = 'var(--text-mid)';
          }}
          onMouseLeave={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'transparent';
            el.style.color = 'var(--text-lo)';
          }}
          title="사이드바 열기"
        >
          <ExpandIcon />
        </button>
      )}

      {/* 3. Section label — "최근 미팅" + new-meeting button (expanded only) */}
      {!collapsed && (
        <div
          className="flex items-center justify-between"
          style={{ padding: '14px 8px 6px', flexShrink: 0 }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: 'var(--text-lo)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            }}
          >
            최근 미팅
          </span>
          <button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            className="flex items-center justify-center rounded-md transition-colors disabled:opacity-50"
            style={{
              width: 20, height: 20,
              color: 'var(--text-lo)',
              background: 'transparent',
              border: 'none',
              cursor: createMutation.isPending ? 'not-allowed' : 'pointer',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (createMutation.isPending) return;
              const el = e.currentTarget as HTMLElement;
              el.style.background = 'var(--e3)';
              el.style.color = 'var(--text-mid)';
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLElement;
              el.style.background = 'transparent';
              el.style.color = 'var(--text-lo)';
            }}
            title="새 회의"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {/* 4. Meeting list — scrollable, hidden when collapsed */}
      {!collapsed && (
        <nav className="flex-1 overflow-y-auto">
          {meetingsQuery.isLoading && (
            <div className="space-y-1" style={{ padding: '4px 0' }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-md"
                  style={{ height: 28, background: 'var(--e2)' }} />
              ))}
            </div>
          )}
          {!meetingsQuery.isLoading && meetings.length === 0 && (
            <p className="text-center text-xs" style={{ padding: '16px 8px', color: 'var(--text-lo)' }}>
              미팅이 없습니다
            </p>
          )}
          <ul className="space-y-0.5">
            {meetings.map((meeting) => (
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
      )}
      {/* spacer when collapsed — push footer to bottom */}
      {collapsed && <div className="flex-1" />}

      {/* 5. Footer — avatar + theme toggle + logout */}
      <div
        className="flex items-center flex-shrink-0"
        style={{ gap: 6, padding: '8px 4px 0', marginTop: 8 }}
      >
        <div
          className="flex items-center justify-center flex-shrink-0"
          style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'var(--accent-subtle)',
            color: 'var(--accent)',
            fontSize: 10,
            fontWeight: 700,
          }}
          title={user?.name ?? user?.email ?? '사용자'}
        >
          {initials}
        </div>
        <span
          className="collapsible flex-1 truncate"
          style={{ fontSize: 12, color: 'var(--text-mid)' }}
        >
          {user?.name ?? user?.email ?? '사용자'}
        </span>
        <button
          type="button"
          onClick={toggleTheme}
          className="collapsible flex items-center justify-center rounded-md transition-colors flex-shrink-0"
          style={{
            width: 24, height: 24, borderRadius: 7,
            color: 'var(--text-lo)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'var(--e3)';
            el.style.color = 'var(--text-mid)';
          }}
          onMouseLeave={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'transparent';
            el.style.color = 'var(--text-lo)';
          }}
          title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
        <button
          type="button"
          onClick={() => { void handleSignOut(); }}
          className="collapsible flex items-center justify-center rounded-md transition-colors flex-shrink-0"
          style={{
            width: 24, height: 24, borderRadius: 7,
            color: 'var(--text-lo)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'var(--e3)';
            el.style.color = 'var(--text-mid)';
          }}
          onMouseLeave={(e) => {
            const el = e.currentTarget as HTMLElement;
            el.style.background = 'transparent';
            el.style.color = 'var(--text-lo)';
          }}
          title="로그아웃"
        >
          <LogoutIcon />
        </button>
      </div>
    </aside>
  );
}

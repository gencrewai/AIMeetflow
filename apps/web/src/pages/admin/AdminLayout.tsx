import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

const NAV_ITEMS = [
  { path: '/admin/users', label: '사용자 관리' },
  { path: '/admin/audit-logs', label: '감사 로그' },
  { path: '/admin/feature-flags', label: 'Feature Flags' },
] as const;

function AdminLayout({ children }: { children: ReactNode }): JSX.Element {
  const location = useLocation();

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--main-bg)' }}>
      {/* Admin sidebar */}
      <aside
        className="flex h-screen w-56 flex-col"
        style={{ background: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)' }}
      >
        <div className="flex items-center gap-2 px-4 py-[13px]" style={{ borderBottom: '1px solid var(--sidebar-border)' }}>
          <div
            className="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold text-white flex-shrink-0"
            style={{ background: 'var(--status-pending)' }}
          >
            A
          </div>
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            관리자
          </span>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {NAV_ITEMS.map(item => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="block rounded-md px-3 py-2 text-xs font-medium transition-colors"
                style={{
                  background: active ? 'var(--sidebar-item-active)' : 'transparent',
                  color: active ? 'var(--sidebar-text-active)' : 'var(--sidebar-text)',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-3" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <Link
            to="/meetings"
            className="block rounded-md px-3 py-2 text-xs transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            미팅으로 돌아가기
          </Link>
        </div>
      </aside>

      {/* Content */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}

export default AdminLayout;

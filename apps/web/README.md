# @meetflow/web

React + TypeScript + Vite frontend for meetflow.

## Stack

- React 18 + TypeScript 5
- Vite 5
- TanStack Query v5
- React Hook Form + Zod
- Tailwind CSS 3
- React Router v6

## Scripts

Run from the repo root with pnpm:

```bash
pnpm --filter @meetflow/web dev        # Vite dev server on http://localhost:3030
pnpm --filter @meetflow/web build      # Type-check + production build
pnpm --filter @meetflow/web preview    # Preview built bundle on port 3030
pnpm --filter @meetflow/web typecheck  # tsc --noEmit
pnpm --filter @meetflow/web lint       # ESLint
```

## Port

The dev server runs on **port 3030** (frontend range 3000–3099, increment by 10 to avoid collisions with sibling projects).

## Layout

```
src/
  main.tsx           Mount + QueryClientProvider + BrowserRouter
  App.tsx            Routes (/login, /meetings)
  index.css          Tailwind base/components/utilities
  lib/
    queryClient.ts   Configured TanStack QueryClient (retry: 1, staleTime: 30s)
  pages/
    LoginPage.tsx    Email/password form, RHF + Zod (LoginRequestSchema)
    MeetingsPage.tsx Meetings list with TanStack Query (stub queryFn)
```

## Status

S1 skeleton — pages are stubs. API wiring is tracked under FIXME(S2) comments.

# meetflow Design Tokens

> Source: [ui-prototypes/proto-meeting-detail-product.html](../../ui-prototypes/proto-meeting-detail-product.html)
> Companion: [design-tokens.json](./design-tokens.json) (machine-readable)
> Principles: [ui-prototypes/DESIGN_GUIDE.md](../../ui-prototypes/DESIGN_GUIDE.md)
> Last updated: 2026-04-15

Single source of truth for color, elevation, type, and spacing tokens.
React app consumes these through CSS variables in [apps/web/src/index.css](../../apps/web/src/index.css).

---

## Theme Strategy

Both `dark` (default) and `light` themes are defined. Tokens are surfaced as CSS variables — components reference variables only, never raw color values (per 02-code Hard Bans: "no hardcoded color values").

The web app currently ships dark-only. Light theme tokens are reserved for the Settings → Theme toggle (Linear pattern, deferred work).

---

## Color Tokens

### Background & Elevation

Inspired by Gemini / Railway elevation: dark theme uses translucent white overlays so cards stack visibly without garish color shifts.

| Token | Dark | Light | Usage |
|-------|------|-------|-------|
| `--bg` | `#111113` | `#f5f5f7` | Page root |
| `--e1` | `rgba(255,255,255,0.03)` | `#ffffff` | Sidebar, lowest surface |
| `--e2` | `rgba(255,255,255,0.06)` | `#f9f9fb` | Cards, panels |
| `--e3` | `rgba(255,255,255,0.10)` | `#f2f2f5` | Hover states, dropdowns |

### Text

Opacity-based for dark theme — keeps a single hue while adapting to elevation.

| Token | Dark | Light | Usage |
|-------|------|-------|-------|
| `--text-hi` | `rgba(255,255,255,0.92)` | `rgba(0,0,0,0.88)` | Primary text, headings |
| `--text-mid` | `rgba(255,255,255,0.52)` | `rgba(0,0,0,0.48)` | Secondary text, muted icons |
| `--text-lo` | `rgba(255,255,255,0.24)` | `rgba(0,0,0,0.28)` | Disabled, placeholder, decorative |

### Borders

| Token | Dark | Light |
|-------|------|-------|
| `--border` | `rgba(255,255,255,0.07)` | `rgba(0,0,0,0.08)` |
| `--border-subtle` | `rgba(255,255,255,0.04)` | `rgba(0,0,0,0.05)` |

### Accent (Brand)

Only one accent. Reserved for **primary CTAs** (e.g., "회의록 작성", "녹음 시작"). Never used for progress indicators or background highlights — see `--text-mid` for those.

| Token | Dark | Light |
|-------|------|-------|
| `--accent` | `#7c5af5` (purple) | `#6644e8` |
| `--accent-hover` | `#6b48e8` | `#5534d8` |
| `--accent-glow` | `rgba(124,90,245,0.18)` | `rgba(102,68,232,0.12)` |
| `--accent-subtle` | `rgba(124,90,245,0.10)` | `rgba(102,68,232,0.07)` |

### Status

Muted on purpose (Radix step 8 instead of step 9). Status indicators repeat across the screen — saturated values steal attention from CTAs.

| Token | Dark | Light | Usage |
|-------|------|-------|-------|
| `--green` | `#30c87c` | `#28a86c` | success / done |
| `--green-subtle` | `rgba(48,200,124,0.12)` | `rgba(40,168,108,0.08)` | success bg |
| `--red` | `#f05858` | `#e04848` | error / failed |
| `--red-subtle` | `rgba(240,88,88,0.10)` | `rgba(224,72,72,0.08)` | error bg |
| `--amber` | `#f0a840` | `#c88428` | pending / warning |

### Shadows

| Token | Dark | Light |
|-------|------|-------|
| `--shadow-card` | `0 0 0 1px rgba(255,255,255,0.05), 0 1px 3px rgba(0,0,0,0.20)` | `0 0 0 1px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.06)` |
| `--shadow-float` | `0 8px 28px rgba(0,0,0,0.36), 0 0 0 1px rgba(255,255,255,0.05)` | `0 8px 32px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.06)` |

---

## Typography

```css
font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
font-feature-settings: "ss01", "cv05";
-webkit-font-smoothing: antialiased;
```

Base size: **14px**. Headings step up via Tailwind utilities (`text-base`, `text-lg`, `text-2xl`).

> The prototype uses Geist via Google Fonts. Pretendard remains an option for KR-heavy content (per AI agent design guide).

---

## Radius & Spacing

| Token | Value |
|-------|-------|
| `--radius` | `14px` |
| spacing unit | `4px` (Tailwind default) |

---

## Principles (DO NOT VIOLATE)

| Principle | Rule |
|-----------|------|
| Status colors | Use muted variants only. **Never raw `#10b981` / `#ef4444` / `#f59e0b`** in components. |
| Accent usage | Reserved for primary CTAs. **Forbidden for progress / loading / waveform** — use `--text-mid`. |
| State containers | Independent containers per state (idle / processing / error / done). No nesting; toggle with `display`. |
| Badges | Pick ONE of `{bg, border, text-color}`. Never combine all three. |
| Ghost button | Use for cancel / stop / close. Reserve destructive variant (`--red`) for irreversible deletes. |
| No duplicate info | Same info should not appear in two places at once. |

---

## Migration Note

`apps/web/src/index.css` previously used a different palette (saturated `#10b981` greens, blue `#4f6ef7` accent, fixed `#13151f` background). Phase 0 of feature/260415-meeting-detail-redesign maps the legacy variable names (`--accent`, `--text-primary`, `--main-bg`, `--status-done`, etc.) onto the new prototype tokens so that all 16 consuming files inherit the new look without component edits. New components written from Phase 1 onward should use the **new tokens directly** (`--text-hi`, `--e2`, `--green`, etc.), not the legacy aliases.

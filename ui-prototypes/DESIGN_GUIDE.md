# UI 디자인 가이드 — AI 생성 패턴 vs 개선 방향

> meetflow 프로토타입 작업 중 직접 확인한 인사이트.
> AI 코딩 에이전트에게 UI를 맡길 때 생기는 문제와 해결 방향을 정리한다.
> Last updated: 2026-04-10

---

## 1. AI 초기 생성 vs 개선 후 — 핵심 패턴 차이

### 상태 컬러 — 채도 과다

| | Before (AI 기본값) | After (개선) |
|--|-----------------|------------|
| 완료 | `#30a46c` (선명한 초록) | `#3e8b65` (차분한 초록) |
| 실패 | `#e05050` (강한 빨강) | `#b85050` (낮은 명도) |
| 대기 | `#e5a44a` (포화된 주황) | `#a07838` (황갈색) |

**문제**: 상태 표시는 화면 전체에 반복 등장한다. 채도 높은 원색이 여러 개 동시에 보이면 시선이 분산되고, CTA나 에러보다 배경 상태값이 더 눈에 띈다.

**원칙**: status 컬러 = 가독성만 확보하면 된다. Radix UI 기준으로 step 9 → step 8 수준으로 낮춘다.

---

### Accent 색 — 진행 UI에 남용

| 요소 | Before | After |
|------|--------|-------|
| 진행률 숫자 | `var(--accent)` 파란색 | `var(--text-primary)` |
| 진행 아이콘 | `var(--accent)` | `var(--text-muted)` |
| 파형 바 | `var(--accent)` | `var(--text-muted)` |

**문제**: Accent 색 = "여기 클릭하세요" 신호다. 처리 중 인디케이터에 accent를 쓰면 "행동 요구" 신호와 혼동된다. 대기 화면은 neutral이어야 한다.

---

### 상태 컨테이너 — 중첩 구조

```
Before (AI 기본값)
└── upload-state
    ├── dropzone
    └── progress-section  ← 중첩

After (개선)
├── upload-state      ← idle
├── processing-state  ← 독립
├── error-state       ← 독립
└── completed-state   ← 독립
```

**문제**: 상태 중첩 시 전환해도 부모 컨테이너가 남아 크기/패딩이 유지된다. 처리 중 화면이 작게 보이는 버그가 여기서 발생했다.

**원칙**: 상태는 독립 컨테이너로 분리하고 JS로 `display` 전환.

---

### 배지 — 배경 + 보더 이중 적용

```css
/* Before — AI 자동 생성 패턴 */
.badge-success { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; }
.badge-error   { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
.badge-warning { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
.badge-info    { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; }

/* After — 하나만 선택 */
.badge-success { color: #3e8b65; }   /* 텍스트 컬러만 */
```

**문제**: 배경+보더+텍스트 3겹 조합을 모든 항목에 반복하면 어드민 스타일이 된다. 상태 구분이 진짜 필요한 곳에만, 하나만 선택해서 쓴다.

---

### 파괴적이지 않은 액션 — 과도한 강조

```
Before: 녹음 중지 → primary 버튼 또는 destructive 버튼
After:  녹음 중지 → ghost 버튼 (투명 배경, muted 보더, muted 텍스트)
```

**원칙**: 강조 버튼은 "사용자가 해야 할 중요한 행동"에만. 녹음 종료는 단순 상태 전환이지 위험한 액션이 아니다. (진짜 파괴적 액션 = 파일 삭제, 계정 탈퇴 → destructive 버튼)

---

### 동일 정보 이중 표시

```
Before: 녹음 중 → 상태 뱃지("녹음 중") + 헤더 REC 필 동시 노출
After:  녹음 중 → 상태 뱃지 숨김 + 헤더 REC 필만
```

**원칙**: 같은 정보를 두 곳에서 동시에 보여주지 않는다.

---

## 2. 이 작업에서 찾은 것들

### 색상 시스템 설계 방향

- **포인트 컬러 1개 + semantic 2~3색**이 기본. 그 이상은 과다.
- semantic 컬러(success/warning/error)는 muted 버전으로. 원색 그대로 쓰지 않는다.
- 진행/로딩 UI는 neutral 계열. 포인트 컬러는 "행동 유도"용으로만.

### 상태 설계 원칙

- 상태마다 독립 컨테이너. 중첩 금지.
- 상태 전환은 `display: none / flex / block`으로. CSS 애니메이션은 그 위에 선택적으로.
- 화면에 동시에 보이는 "현재 상태" 표시는 1개만.

### Ghost 버튼 사용 기준

| 버튼 유형 | 사용 상황 |
|---------|---------|
| Primary | 화면의 핵심 CTA 1개 |
| Secondary | 보조 액션 |
| Ghost | 취소, 중지, 닫기 — 행동은 맞지만 강조 불필요 |
| Destructive | 되돌릴 수 없는 삭제/초기화 |

---

## 3. 한국 서비스 기준 — 실제 참고할 수 있는 것들

### 정보 밀도 오해 수정

> "한국 유저 = 정보 밀도 높음" → **포털/어드민/공공에서 온 편견**

| 서비스 유형 | 밀도 | 예시 |
|---------|------|------|
| 포털 / 공공 / 레거시 금융 | 높음 | 네이버 메인, 정부24 |
| 어드민 / 사내 시스템 | 높음 | ERP, CRM |
| **소비자 SaaS / 앱** | **낮음~중간** | **토스, 당근, 배민, 카카오뱅크** |

**토스, 당근, 배민은 서양 동급 서비스보다 더 넓은 여백, 더 큰 폰트를 쓴다.**

meetflow 같은 B2B 협업 SaaS → Linear / Notion 정도의 중간 밀도가 기준.

---

### 참고 레퍼런스

#### 한국 소비자앱 디자인 시스템 (공개)

**SEED Design System** (당근마켓)
- seed-design.io
- 컴포넌트 + 컬러 토큰 전체 공개
- 한국 소비자앱 기준 컴포넌트 밀도, 여백, 타이포그래피 확인용

**Toss Design System (TDS) — 컬러 철학**
- toss.tech/article/tds-color-system-update
- OKLCH 색공간 기반 컬러 팔레트 설계
- `oklch(L C H)` — 채도(C) 조정이 선형적이어서 muted 버전 만들기 쉬움

#### 글로벌 참고

**Radix UI Colors** — radix-ui.com/colors
- 12-step 팔레트 시스템
- step 9 = 기본 포화도, step 8 = muted 버전 기준

**Shadcn/ui** — ui.shadcn.com
- 컴포넌트 패턴 레퍼런스. CSS 변수 기반 토큰 구조.

#### AI 코딩 에이전트용 디자인 문서

**awesome-design-md** — github.com/VoltAgent/awesome-design-md
- 55+ 프로젝트의 DESIGN.md 파일 모음
- AI에게 디자인 시스템을 전달하는 문서 형식 레퍼런스

---

### meetflow에 적용할 기준점

| 항목 | 기준 |
|------|------|
| 스타일 레퍼런스 | Linear (다크 테마) / Notion (라이트 테마) |
| 정보 밀도 | 중간 — 포털보다 훨씬 낮음 |
| 폰트 | Pretendard, 본문 14px 이상 |
| 포인트 컬러 | 1개 단일 컬러 (파란/보라 기본값 피할 것) |
| status 컬러 | muted 버전 — 원색 금지 |
| 다크 테마 | 개발자/파워유저 옵션으로 제공 (Linear 패턴) |

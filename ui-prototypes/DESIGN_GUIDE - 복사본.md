# meetflow UI Design Guide

> 이 문서는 meetflow 프로토타입 개발 과정에서 직접 검증된 디자인 인사이트를 정리한 것이다.
> proto-meeting-detail.html 작업 중 발견한 AI UI 안티패턴, 한국 서비스 컨텍스트, 참고 레퍼런스를 포함한다.
> Last updated: 2026-04-10

---

## 1. AI가 자동 생성할 때 자주 나타나는 안티패턴

아래는 `backup/` 대비 개선 버전을 직접 비교하면서 확인된 패턴들이다.

### 1-1. 채도 과다 상태 컬러

```
❌ AI 기본값
  --status-done:    #30a46c   ← 진한 민트/초록 (Radix green-9 계열)
  --status-failed:  #e05050   ← 강한 빨강
  --status-pending: #e5a44a   ← 포화도 높은 주황

✅ 개선값 (muted 버전)
  --status-done:    #3e8b65   ← 채도 낮춘 초록
  --status-failed:  #b85050   ← 명도 낮춘 빨강
  --status-pending: #a07838   ← 차분한 황갈색
```

**왜 문제인가**: 상태 표시는 반복적으로 화면에 등장한다. 채도 높은 색이 여러 개 동시에 보이면 시선이 분산되고, 실제 CTA나 에러보다 배경 상태값이 더 눈에 띄는 현상이 발생한다.

**적용 원칙**: status 컬러는 해당 테마의 배경색 위에서 가독성만 확보하면 된다. Radix UI의 "step 9" 포화도보다 한 단계 낮춘 "step 8" 정도로 설정한다.

---

### 1-2. Accent 색 진행 UI 남용

```
❌ AI 기본값
  .processing-pct   { color: var(--accent); }  /* 퍼센트 숫자 — 파란색 */
  .processing-icon  { color: var(--accent); }  /* 아이콘 — 파란색 */
  .wave-bar         { background: var(--accent); }  /* 파형 — 파란색 */

✅ 개선값
  .processing-pct   { color: var(--text-primary); }
  .processing-icon  { color: var(--text-muted); }
  .wave-bar         { background: var(--text-muted); }
```

**왜 문제인가**: 진행/처리 중 상태는 "기다리는 상태"다. Accent 색은 사용자가 행동해야 하는 곳(버튼, 링크, 강조)에 집중시켜야 한다. 처리 중 인디케이터에 accent를 쓰면 "여기 클릭하세요" 신호와 혼동된다.

---

### 1-3. 중첩 상태 컨테이너 구조

```
❌ AI 기본값 — upload-state 안에 progress-section 포함
  <div id="upload-state">
    <div id="dropzone">...</div>
    <div id="progress-section">...</div>  ← 중첩
  </div>

✅ 개선값 — 독립 컨테이너 분리
  <div id="upload-state">...</div>      ← idle
  <div id="processing-state">...</div> ← processing (독립)
  <div id="error-state">...</div>      ← error (독립)
  <div id="completed-state">...</div>  ← completed (독립)
```

**왜 문제인가**: 상태를 중첩하면 전환 시 부모 컨테이너가 남아서 크기/패딩이 유지된다. 처리 중 화면이 아주 작게 보이는 버그가 여기서 발생했다. 상태는 독립 컨테이너로 분리하고 JS로 `display` 전환한다.

---

### 1-4. 뱃지 + 인디케이터 이중 표시

```
❌ AI 기본값
  녹음 시작 → "녹음 중" 상태 뱃지 + REC 라이브 필 동시 표시

✅ 개선값
  녹음 시작 → 상태 뱃지 숨김 + 헤더에 REC 라이브 필만 표시
  녹음 종료 → 상태 뱃지 복원
```

**원칙**: 같은 정보를 두 군데서 동시에 보여주지 않는다.

---

### 1-5. 파괴적 액션에 강조 버튼 사용

```
❌ AI 기본값
  "녹음 중지" 버튼 → primary 또는 destructive 강조 스타일

✅ 개선값
  "녹음 중지" 버튼 → ghost 버튼 (투명 배경, 보더, muted 텍스트)
```

**왜 그런가**: 녹음 "중지"는 위험한 액션이 아니라 단순 종료다. Ghost 버튼으로 충분하며, 과도한 강조는 오히려 불안감을 준다. (반면 "파일 삭제", "계정 탈퇴" 같은 진짜 파괴적 액션에는 destructive 버튼 사용)

---

### 1-6. 배지/상태 표시 과잉

```
❌ AI 기본값
  모든 항목에 배지 부착:
  bg-green-50 border-green-200 text-green-700 "완료"
  bg-red-50   border-red-200   text-red-700   "실패"
  bg-blue-50  border-blue-200  text-blue-700  "처리중"

✅ 개선값
  상태가 의미 있는 항목에만 배지 사용
  배지: 배경색 또는 보더 중 하나만 (둘 다 쓰지 않음)
```

---

## 2. Admin 스타일 vs Product 스타일 비교

meetflow 목업 backup 파일과 현재 버전을 비교하면서 파악한 차이다.

| 항목 | Admin/AI 자동 생성 스타일 | Product 스타일 (개선 후) |
|------|----------------------|----------------------|
| 상태 색상 | 채도 높음, 6색 이상 동시 | muted 계열, 2~3색만 |
| 컨테이너 구조 | 중첩 (card-in-card) | 독립 컨테이너 분리 |
| 진행 UI | Accent 색 남용 | neutral 계열 |
| 버튼 강조 | 모든 버튼에 색상 | 계층 분리 (primary/ghost) |
| 배지 | 배경+보더+텍스트 3겹 | 하나만 선택 |
| 헤더 요소 | 상태 뱃지 + 인디케이터 동시 | 상태에 따라 하나만 표시 |
| 폰트 색상 계층 | 단일 색 반복 | text-primary / text-secondary / text-muted 구분 |

---

## 3. 한국 서비스 UI 컨텍스트 — 정확한 구분

> ⚠️ 흔한 오해: "한국 유저 = 정보 밀도 높음" → **서비스 종류에 따라 다르다**

### 정보 밀도가 높은 곳 (맞는 말)

- **포털**: 네이버, 다음 — 메인 페이지에 뉴스, 검색, 서비스 한 화면에 전부
- **어드민/사내 시스템**: ERP, CRM, 사내 관리툴 — 담당자가 많은 데이터를 한 화면에서 처리
- **공공/금융 레거시**: 정부24, 금융 거래 화면 — 규정상 항목이 많고 압축 표현

### 여백을 많이 쓰는 곳 (오해 수정)

- **토스** — 흰 배경, 큰 폰트, 카드 1개당 많은 여백. 서양 핀테크보다 더 넓음
- **당근마켓** — 리스트 아이템 높이 넉넉, 여백 충분
- **배민** — 카테고리 사이 여백 넓음, 탭바 넉넉한 높이
- **카카오뱅크** — 거의 미니멀리즘 수준

**결론**: 한국 **소비자 SaaS/앱**은 서양 SaaS보다 더 많은 여백, 더 큰 폰트 사용.
정보 밀도 높다는 인식은 포털/어드민/공공 기반으로 형성된 편견.

### meetflow 포지셔닝 기준

meetflow는 **비즈니스 협업 SaaS** (회의 관리/AI 분석). 이 포지셔닝이면:

- 정보 밀도: **중간** — Notion/Linear 정도 (포털보다 훨씬 낮음)
- 여백 기준: Linear 또는 Notion 스타일 참고
- 폰트 크기: 14px 본문 기준 (모바일 고려 시 16px)
- 다크 테마: 개발자/파워유저용 선택 옵션 (Linear 패턴)

---

## 4. 4-테마 시스템 설계 기록

현재 proto-meeting-detail.html은 4개 테마를 CSS custom property로 관리한다.

```
tool-dark   ← 개발자/파워유저용 다크
tool-light  ← 개발자/파워유저용 라이트
product-dark ← 일반 사용자용 다크
product-light ← 일반 사용자용 라이트
```

### 각 테마의 status 컬러 기준

모든 테마에서 status 컬러는 **muted (채도 낮춤)** 원칙 적용:

| 테마 | done | failed | pending |
|------|------|--------|---------|
| tool-dark | #3e8b65 | #b85050 | #a07838 |
| tool-light | #2d7a56 | #a83f3f | #8f6a2a |
| product-dark | #3a8060 | #b04848 | #9a7030 |
| product-light | #2d7a56 | #a83f3f | #8f6a2a |

---

## 5. 참고 레퍼런스

### 오픈소스 디자인 시스템

| 이름 | URL | 특징 |
|------|-----|------|
| **SEED Design System** | seed-design.io | 당근마켓 공식. 완전 공개. 한국 소비자앱 기준 |
| **Toss Design System (TDS)** | toss.tech/article/tds-color-system-update | 컬러 철학 공개. OKLCH 사용. |
| **Shadcn/ui** | ui.shadcn.com | 컴포넌트 레퍼런스. Radix 기반 |
| **Radix UI** | radix-ui.com/colors | 색상 팔레트 설계 철학 (12 step) |

### DESIGN.md 레퍼런스 모음

| 이름 | URL | 용도 |
|------|-----|------|
| **awesome-design-md** | github.com/VoltAgent/awesome-design-md | 55+ DESIGN.md 파일 모음. AI 코딩 에이전트용 디자인 문서 형식 |

### 컬러 시스템

- **OKLCH**: 토스가 채택한 지각적으로 균일한 색공간. `oklch(L C H)` 형식으로 채도 조정이 선형적
- **Radix 12-step**: step 1(배경)~12(텍스트) 체계. status 컬러는 step 9 → step 8로 낮추면 muted 버전

### 한국 소비자앱 디자인 분석 기준점

- 토스 — 여백 활용, 큰 폰트, 단순한 포인트 컬러 (파란색 단일)
- 당근 — SEED 시스템, 오렌지 포인트, 리스트 중심
- 배민 — 민트 포인트, 카테고리 강조, 탭바 5탭
- 카카오뱅크 — 미니멀, 노란색 포인트

**공통점**: 화면 가득 채우는 정보보다, 중요한 것만 크고 명확하게.

---

## 6. 실제 적용한 개선 목록

proto-meeting-detail.html 작업에서 실제로 수정한 항목:

### 6-1. 파일 업로드 + 언어 설정 (우측 패널 추가)

- 컴팩트 dropzone 추가 (전체 화면 대신 카드 내 영역)
- 언어 토글 섹션 (export 섹션 하단)

### 6-2. 처리 상태 독립 컨테이너

- `upload-state` / `processing-state` / `error-state` / `completed-state` 4개로 분리
- `.processing-state { display:flex; align-items:center; justify-content:center; min-height:300px; }` 적용

### 6-3. 상태 컬러 tone-down

- 4개 테마 × 2 legacy alias = 6세트 전부 muted 버전으로 변경

### 6-4. 녹음 헤더 개선

```css
.rec-live-pill {
  background: var(--main-surface-2);
  border: 1px solid var(--main-border);
  border-radius: 99px;
}
.btn-rec-stop {
  background: transparent;
  border: 1px solid var(--main-border);
  color: var(--text-muted);
}
.wave-bar { background: var(--text-muted); }
```

### 6-5. 녹음 중 뱃지 숨김

```js
// startRecording()
document.getElementById('status-badge').style.display = 'none';

// stopRecording()
document.getElementById('status-badge').style.display = '';
```

---

## 7. 체크리스트 — AI에게 UI 수정을 맡길 때

```
[ ] status 컬러가 채도 높은 원색이면 → muted 버전으로 교체 요청
[ ] 처리/진행 중 UI에 accent 색이 쓰였으면 → neutral로 변경 요청
[ ] 상태 컨테이너가 중첩되어 있으면 → 독립 컨테이너로 분리 요청
[ ] 배지에 background+border 둘 다 있으면 → 하나만 선택 요청
[ ] 파괴적이지 않은 stop/cancel 버튼이 강조되어 있으면 → ghost 버튼 변경 요청
[ ] 한국 사용자용이라도 "정보 밀도 높게"가 아닌 서비스 포지셔닝으로 판단
[ ] 포털/어드민 스타일 ≠ 소비자 SaaS 스타일 구분
```

# AI 회의록 자동화 서비스 MVP 상세 기획 문서

---

## 0. 문서 전제

- **Assumptions**
  - [ASSUMPTION] B2B SaaS 모델 (워크스페이스/팀 단위 사용)
  - [ASSUMPTION] 음성 입력은 브라우저 마이크 녹음 + 파일 업로드 두 경로 지원
  - [ASSUMPTION] STT는 OpenAI Whisper API, 화자 분리는 별도 Diarization 모델(pyannote 등) 조합
  - [ASSUMPTION] LLM 정리는 OpenAI GPT-4o 계열 API 사용
  - [ASSUMPTION] 실시간 스트리밍 STT + 녹음 후 배치 처리 모두 지원
  - [ASSUMPTION] 프리 플랜 + 유료 구독(Pro) 2단계 플랜 구조
  - [ASSUMPTION] 음성 파일 저장소: AWS S3 (AES-256 서버사이드 암호화)
  - [ASSUMPTION] 결제: Stripe 연동
- **Constraints**
  - Whisper API 파일 크기 제한 (25MB/요청) → 청크 분할 처리 필요
  - 실시간 스트리밍 STT 구현 방식 미확정 [TBD]
  - 화자 분리 정확도는 음질·참석 인원수에 의존 → 수동 보정 UI 필수
- **Out-of-scope**
  - 화상회의 자체 기능 (Zoom/Teams 등 외부 연동은 Phase 2)
  - 모바일 네이티브 앱 (MVP는 반응형 웹)
  - 다국어 동시 통역 / 실시간 번역
- **Open Questions**
  - 실시간 스트리밍 STT 구현 방식 확정 필요
  - 녹음 파일 보관 기간 정책
  - LLM 프롬프트 커스터마이징 허용 범위
  - 과금 모델 (시간 기준 vs 건수 기준 vs 좌석 기준)

---

# PART 1: 서비스 개요 & 구조

---

## 1. 서비스 개요

- **컨셉**: 회의 음성을 녹음·업로드하면 AI가 실시간/배치로 텍스트를 변환하고, 화자별 대화를 분리한 뒤, LLM이 회의록(요약·액션아이템·결정사항)을 자동 생성하는 서비스
- **해결 문제**: 회의 후 수동 회의록 작성에 소요되는 시간(평균 30~60분)과 정보 누락·왜곡 문제
- **핵심 가치**
  1. 녹음 → 텍스트 → 회의록까지 원스톱 자동화
  2. 화자 분리로 "누가 무슨 말을 했는지" 추적 가능
  3. LLM 기반 요약·액션아이템·결정사항 자동 추출
  4. 팀 단위 회의록 아카이브·검색
- **Target Platform**: Responsive Web (Desktop 우선)
- **성공 지표(KPI)**: [TBD]

---

## 2. 사용자 / 역할 정의

| 역할 | 설명 | 주요 니즈 | 핵심 시나리오 |
|------|------|----------|--------------|
| Guest | 미가입 방문자 | 서비스 이해, 데모 체험 | 랜딩 확인 → 데모 체험 → 회원가입 |
| Member | 워크스페이스 일반 멤버 | 회의 녹음/업로드, 트랜스크립트 확인, 회의록 열람·편집 | 새 회의 생성 → 녹음 → STT 확인 → 회의록 확인·편집 |
| Owner | 워크스페이스 소유자 | Member 기능 + 멤버 관리, 플랜 관리, 사용량 확인 | 워크스페이스 생성 → 멤버 초대 → 플랜 설정 → 사용량 모니터링 |
| Admin | 시스템 관리자 | 전체 운영 모니터링, 사용자/워크스페이스 관리 | 시스템 현황 확인 → 이상 워크스페이스 조치 → 설정 변경 |

---

## 3. 핵심 기능 구조 (Feature Tree)

| 기능ID | 상위기능 | 기능명 | 입력 | 출력 | 우선순위 | 사용 페이지 |
|--------|----------|--------|------|------|----------|-------------|
| F001 | — | 회원가입 | 이메일, 비밀번호 / OAuth 토큰 | 사용자 계정, 인증 토큰 | Must | /signup |
| F002 | — | 로그인 | 이메일+비밀번호 / OAuth 토큰 | 인증 토큰 (JWT) | Must | /login |
| F003 | — | 워크스페이스 생성 | 워크스페이스명 | 워크스페이스 엔티티 | Must | /dashboard, /settings/workspace |
| F004 | F003 | 멤버 초대 | 이메일 목록 | 초대 이메일 발송, 멤버 추가 | Must | /settings/workspace |
| F005 | F003 | 멤버 역할 변경 | 멤버ID, 새 역할 | 역할 업데이트 | Must | /settings/workspace |
| F006 | — | 실시간 녹음 시작 | 마이크 스트림, 회의 메타정보 | Recording 엔티티, 오디오 스트림 | Must | /meetings/new, /meetings/:id/recording |
| F007 | F006 | 실시간 녹음 중지/완료 | 녹음 종료 신호 | 오디오 파일 저장, Recording 상태 변경 | Must | /meetings/:id/recording |
| F008 | — | 파일 업로드 | 오디오 파일 (mp3, wav, m4a, webm) | Recording 엔티티, 파일 저장 | Must | /meetings/new |
| F009 | — | STT 변환 (Whisper) | Recording 파일 | Transcript (타임스탬프별 텍스트) | Must | /meetings/:id/transcript |
| F010 | F009 | 오디오 청크 분할 | 대용량 오디오 파일 | 25MB 이하 청크 목록 | Must | (백그라운드) |
| F011 | — | 화자 분리 (Diarization) | 오디오 파일 | 화자별 세그먼트 (speaker_id, start, end) | Must | /meetings/:id/transcript |
| F012 | — | 실시간 스트리밍 STT | 오디오 스트림 (WebSocket) | 실시간 텍스트 청크 (SSE/WS) | Must | /meetings/:id/recording |
| F013 | — | 트랜스크립트 편집 | 세그먼트ID, 수정 텍스트/화자 라벨 | 업데이트된 세그먼트 | Must | /meetings/:id/transcript |
| F014 | — | LLM 회의록 생성 | Transcript 전문, 프롬프트 템플릿 | Minutes (요약, 액션아이템, 결정사항) | Must | /meetings/:id/minutes |
| F015 | F014 | 회의록 재생성 | Transcript + 수정 요청 사항 | 갱신된 Minutes | Must | /meetings/:id/minutes |
| F016 | — | 회의록 편집·확정 | Minutes 수정 내용 | 최종 확정 Minutes | Must | /meetings/:id/minutes |
| F017 | — | 회의 검색 | 키워드, 날짜 범위, 참석자 | 검색 결과 목록 | Must | /meetings |
| F018 | — | 회의록 내보내기 | Meeting ID, 형식 (PDF/MD) | 파일 다운로드 | Should | /meetings/:id/minutes |
| F019 | — | 플랜·구독 관리 | 플랜 선택, 결제 정보 | 구독 상태 변경 | Should | /settings/billing |
| F020 | — | 사용량 조회 | 워크스페이스 ID, 기간 | 사용량 통계 (녹음 시간, 회의 수, 저장 용량) | Should | /dashboard, /settings/billing |
| F021 | — | 관리자 워크스페이스 관리 | 검색·필터 조건 | 워크스페이스 목록, 상태 변경 | Must | /admin/workspaces |
| F022 | — | 관리자 사용자 관리 | 검색·필터 조건 | 사용자 목록, 상태 변경 | Must | /admin/users |
| F023 | — | 관리자 사용량·과금 모니터링 | 기간, 필터 | 전체 사용량 통계, API 비용 | Must | /admin/usage |
| F024 | — | 관리자 시스템 설정 | 설정 항목, 값 | 설정 업데이트 | Must | /admin/settings |

---

## 4. Data Model & ERD

### 4.1 핵심 엔티티 목록

| 엔티티명 | 주요 필드 | 상태필드 | 관계 |
|----------|-----------|----------|------|
| User | id, email, name, password_hash, oauth_provider, oauth_id, avatar_url, created_at, updated_at | active, suspended, deleted | 1:N WorkspaceMember |
| Workspace | id, name, slug, owner_id, plan, created_at, updated_at | active, suspended, deleted | 1:N WorkspaceMember, 1:N Meeting |
| WorkspaceMember | id, workspace_id, user_id, role(member/owner), joined_at | active, removed | N:1 Workspace, N:1 User |
| Meeting | id, workspace_id, title, description, created_by, meeting_date, duration_seconds, participant_names, created_at, updated_at | created, recording, processing, transcribed, summarized, confirmed, archived | N:1 Workspace, 1:1 Recording, 1:1 Transcript, 1:1 Minutes |
| Recording | id, meeting_id, file_url, file_size_bytes, format, duration_seconds, created_at | uploading, uploaded, processing, completed, failed | N:1 Meeting |
| Transcript | id, meeting_id, language, full_text, word_count, created_at, updated_at | pending, processing, completed, edited, failed | N:1 Meeting, 1:N TranscriptSegment |
| TranscriptSegment | id, transcript_id, speaker_id, speaker_label, start_time, end_time, text, confidence, is_edited | — | N:1 Transcript, N:1 Speaker |
| Speaker | id, meeting_id, label(화자1, 화자2…), display_name, voice_profile_ref | — | N:1 Meeting, 1:N TranscriptSegment |
| Minutes | id, meeting_id, summary, action_items(JSON), decisions(JSON), key_topics(JSON), raw_llm_response, prompt_template_id, created_at, updated_at | pending, generating, generated, edited, confirmed | N:1 Meeting |
| Subscription | id, workspace_id, plan(free/pro), status, stripe_subscription_id, current_period_start, current_period_end, created_at | trial, active, past_due, canceled | N:1 Workspace |
| UsageLog | id, workspace_id, meeting_id, type(recording/stt/diarization/llm), consumed_units, cost_estimate, created_at | — | N:1 Workspace, N:1 Meeting |

### 4.2 관계 구조

- User 1:N WorkspaceMember N:1 Workspace (사용자는 여러 워크스페이스 참여 가능)
- Workspace 1:N Meeting (워크스페이스에 여러 회의)
- Meeting 1:1 Recording (회의당 하나의 녹음)
- Meeting 1:1 Transcript (회의당 하나의 트랜스크립트)
- Meeting 1:N Speaker (회의당 여러 화자)
- Transcript 1:N TranscriptSegment (트랜스크립트에 여러 발화 구간)
- Meeting 1:1 Minutes (회의당 하나의 회의록)
- Workspace 1:1 Subscription (워크스페이스당 하나의 구독)
- Workspace 1:N UsageLog (사용량 로그 누적)

---

## 5. IA (정보 구조)

```
📁 AI 회의록 자동화 서비스
├── 📁 공개 영역 (Guest+)
│   ├── 랜딩 페이지 (/)
│   ├── 회원가입 (/signup)
│   └── 로그인 (/login)
├── 📁 사용자 영역 (Member+)
│   ├── 대시보드 (/dashboard)
│   ├── 📁 회의 관리
│   │   ├── 새 회의 (/meetings/new)
│   │   ├── 녹음 중 (/meetings/:id/recording)
│   │   ├── 트랜스크립트 (/meetings/:id/transcript)
│   │   ├── 회의록 (/meetings/:id/minutes)
│   │   ├── 회의 상세 (/meetings/:id)
│   │   └── 회의 목록 (/meetings)
│   └── 📁 설정
│       └── 프로필 설정 (/settings/profile)
├── 📁 워크스페이스 소유자 영역 (Owner)
│   ├── 워크스페이스 설정 (/settings/workspace)
│   └── 플랜·결제 (/settings/billing)
└── 📁 관리자 영역 (Admin)
    ├── 관리자 대시보드 (/admin)
    ├── 워크스페이스 관리 (/admin/workspaces)
    ├── 사용자 관리 (/admin/users)
    ├── 사용량·과금 (/admin/usage)
    └── 시스템 설정 (/admin/settings)
```

---

# PART 2: 전체 페이지 상세 (화면정의서)

---

## 6. 페이지 상세

---

### 6.1 랜딩 페이지 (/)

- **목적**: 서비스 소개, 가치 전달, 가입 유도
- **대상 사용자**: Guest
- **호출 기능**: (없음 — CTA 링크만 제공)

#### 6.1.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| hero_title | Text(Static) | string | — | "회의 끝나면, 회의록도 끝나 있도록" | — | 서비스 핵심 카피 |
| hero_subtitle | Text(Static) | string | — | "AI가 녹음부터 요약까지 자동으로" | — | 보조 설명 |
| cta_signup | Button | — | — | — | — | /signup 이동 |
| cta_demo | Button | — | — | — | — | 데모 섹션 스크롤 |
| feature_section | Card Grid | — | — | — | — | 핵심 기능 3~4개 소개 |
| demo_audio_player | Audio Player | — | — | — | — | 샘플 녹음 재생 |
| demo_transcript | Read-only Text | — | — | — | — | 샘플 트랜스크립트 표시 |
| demo_minutes | Read-only Text | — | — | — | — | 샘플 회의록 표시 |
| pricing_section | Card Grid | — | — | — | — | Free/Pro 플랜 비교 |
| footer_links | Link Group | — | — | — | — | 이용약관, 개인정보처리방침 |

#### 6.1.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| CTA "무료로 시작하기" 클릭 | — | /signup으로 라우팅 | 회원가입 페이지 렌더링 | — | — |
| CTA "데모 보기" 클릭 | — | 데모 섹션으로 스무스 스크롤 | — | — | — |
| 데모 오디오 재생 | — | 오디오 재생 + 트랜스크립트 하이라이트 동기화 | — | — | — |

#### 6.1.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| (없음 — 정적 페이지) | — | — | — | Public | — |

---

### 6.2 회원가입 (/signup)

- **목적**: 신규 사용자 계정 생성
- **대상 사용자**: Guest
- **호출 기능**: F001

#### 6.2.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| name | Text Input | string | Y | — | 2~50자, 특수문자 제한 | 사용자 이름 |
| email | Email Input | string | Y | — | 이메일 형식, 중복 불가 | 로그인 ID |
| password | Password Input | string | Y | — | 8자 이상, 영문+숫자+특수문자 1개 이상 | — |
| password_confirm | Password Input | string | Y | — | password와 일치 | — |
| agree_terms | Checkbox | boolean | Y | false | true여야 제출 가능 | 이용약관 동의 |
| agree_privacy | Checkbox | boolean | Y | false | true여야 제출 가능 | 개인정보처리방침 동의 |
| btn_signup | Button | — | — | — | 모든 필수 필드 유효 시 활성화 | — |
| btn_google_oauth | Button | — | — | — | — | Google OAuth 가입 |
| link_login | Link | — | — | — | — | 이미 계정이 있으신가요? → /login |

#### 6.2.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| btn_signup 클릭 | 모든 필드 유효 | 로딩 스피너, 버튼 비활성화 | /dashboard 리다이렉트 + 토스트 "가입 완료" | 에러 메시지 인라인 표시 | E004(유효성), E005(이메일 중복) |
| btn_google_oauth 클릭 | — | Google OAuth 팝업/리다이렉트 | OAuth 콜백 → /dashboard | OAuth 실패 토스트 | E001 |
| email 입력 blur | — | 실시간 중복 검사 → 통과 시 ✓, 중복 시 에러 텍스트 | — | "이미 사용 중인 이메일입니다" | E005 |
| password 입력 | — | 강도 인디케이터 (약/보통/강) | — | — | — |

#### 6.2.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/auth/signup | POST | { name, email, password } | { user_id, access_token, refresh_token } | Public | E004, E005, E006 |
| /api/auth/oauth/google | POST | { oauth_token } | { user_id, access_token, refresh_token } | Public | E001, E006 |
| /api/auth/check-email | GET | ?email={email} | { available: boolean } | Public | E006 |

---

### 6.3 로그인 (/login)

- **목적**: 기존 사용자 인증
- **대상 사용자**: Guest
- **호출 기능**: F002

#### 6.3.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| email | Email Input | string | Y | — | 이메일 형식 | — |
| password | Password Input | string | Y | — | 비어있지 않음 | — |
| remember_me | Checkbox | boolean | N | false | — | 로그인 상태 유지 |
| btn_login | Button | — | — | — | email + password 입력 시 활성화 | — |
| btn_google_oauth | Button | — | — | — | — | Google OAuth 로그인 |
| link_signup | Link | — | — | — | — | 계정이 없으신가요? → /signup |
| link_forgot_pw | Link | — | — | — | — | 비밀번호를 잊으셨나요? |

#### 6.3.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| btn_login 클릭 | email + password 입력 | 로딩 스피너 | /dashboard 리다이렉트 | "이메일 또는 비밀번호가 일치하지 않습니다" | E001 |
| btn_google_oauth 클릭 | — | Google OAuth 팝업 | OAuth 콜백 → /dashboard | OAuth 실패 토스트 | E001 |
| 로그인 5회 연속 실패 | — | 30초 대기 안내 + 입력 비활성화 | — | "잠시 후 다시 시도해주세요" | E007(Rate Limit) |

#### 6.3.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/auth/login | POST | { email, password, remember_me } | { access_token, refresh_token, user } | Public | E001, E006, E007 |
| /api/auth/oauth/google | POST | { oauth_token } | { access_token, refresh_token, user } | Public | E001, E006 |

---

### 6.4 대시보드 (/dashboard)

- **목적**: 최근 회의 목록, 사용량 요약, 빠른 액션 제공
- **대상 사용자**: Member, Owner
- **호출 기능**: F003, F006, F008, F017, F020

#### 6.4.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| workspace_selector | Dropdown | string (workspace_id) | Y | 현재 워크스페이스 | — | 여러 워크스페이스 소속 시 전환 |
| btn_new_meeting | Button (Primary) | — | — | — | — | /meetings/new 이동 |
| recent_meetings_list | Card List | Meeting[] | — | — | — | 최근 5개 회의, 상태 배지 포함 |
| usage_summary | Stat Cards | — | — | — | — | 이번 달 녹음 시간, 회의 수, 저장 용량 |
| quick_search | Search Input | string | N | — | — | 키워드 입력 → /meetings?q= 이동 |
| empty_state | Illustration + Text | — | — | — | — | 회의가 없을 때 안내 |

#### 6.4.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | 인증 완료 | 최근 회의 + 사용량 로딩 | 데이터 렌더링 | 에러 토스트 | E001, E006 |
| workspace_selector 변경 | 2개 이상 워크스페이스 소속 | 전체 데이터 새로고침 | 해당 워크스페이스 데이터 표시 | — | — |
| btn_new_meeting 클릭 | — | /meetings/new 이동 | — | — | — |
| 회의 카드 클릭 | — | /meetings/:id 이동 | — | — | — |
| quick_search Enter | 키워드 입력 | /meetings?q={keyword} 이동 | — | — | — |

#### 6.4.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/workspaces/:wsId/meetings?limit=5&sort=created_at:desc | GET | — | { meetings: Meeting[], total } | Member+ | E001, E002, E006 |
| /api/workspaces/:wsId/usage/summary | GET | ?period=current_month | { recording_hours, meeting_count, storage_mb } | Member+ | E001, E002, E006 |
| /api/user/workspaces | GET | — | { workspaces: Workspace[] } | Member+ | E001, E006 |

---

### 6.5 새 회의 (/meetings/new)

- **목적**: 회의 생성 + 실시간 녹음 시작 또는 파일 업로드
- **대상 사용자**: Member, Owner
- **호출 기능**: F006, F008

#### 6.5.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| title | Text Input | string | Y | "YYYY-MM-DD 회의" (자동생성) | 1~100자 | 회의 제목 |
| description | Textarea | string | N | — | 최대 500자 | 회의 설명/안건 |
| meeting_date | Date Picker | datetime | N | 현재 시각 | 미래 날짜 가능 | 회의 일시 |
| participant_names | Tag Input | string[] | N | — | 태그당 1~30자, 최대 20명 | 참석자 이름 (화자 라벨용) |
| language | Dropdown | string | Y | "ko" | ko, en, ja, zh | STT 언어 설정 |
| mode_selector | Radio/Tab | enum | Y | "record" | "record" / "upload" | 녹음 모드 선택 |
| btn_start_recording | Button (Primary) | — | — | — | mode=record 시 활성화 | 마이크 권한 요청 후 녹음 시작 |
| file_upload | File Dropzone | File | — | — | mp3, wav, m4a, webm / 최대 500MB | mode=upload 시 표시 |
| btn_upload | Button (Primary) | — | — | — | 파일 선택 완료 시 활성화 | 업로드 시작 |

#### 6.5.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| btn_start_recording 클릭 | title 입력, mode=record | 마이크 권한 팝업 → 허용 시 Meeting 생성 → /meetings/:id/recording 이동 | 녹음 화면 진입 | 마이크 거부 시 안내 메시지 | E004, E006 |
| file_upload 파일 드롭/선택 | mode=upload | 파일 미리보기 (이름, 크기, 형식) | — | 형식/크기 초과 시 인라인 에러 | E004 |
| btn_upload 클릭 | 파일 유효, title 입력 | 업로드 프로그레스 바 표시 → Meeting 생성 → 자동 STT 처리 시작 → /meetings/:id 이동 | 업로드 완료 토스트 | 업로드 실패 에러 | E004, E006 |
| language 변경 | — | 선택된 언어 표시 | — | — | — |
| participant_names 태그 추가 | — | 태그 UI 추가, 중복 시 경고 | — | — | — |

#### 6.5.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/workspaces/:wsId/meetings | POST | { title, description, meeting_date, participant_names, language } | { meeting_id, status: "created" } | Member+ | E001, E002, E004, E006 |
| /api/meetings/:meetingId/recording/upload | POST (multipart) | file, Content-Type: multipart/form-data | { recording_id, status: "uploading" } | Member+ | E001, E002, E004, E006 |
| /api/meetings/:meetingId/recording/upload/presigned | GET | — | { upload_url, fields } | Member+ | E001, E002 |

---

### 6.6 녹음 중 — 실시간 (/meetings/:id/recording)

- **목적**: 실시간 마이크 녹음 + 스트리밍 STT 텍스트 표시
- **대상 사용자**: Member, Owner
- **호출 기능**: F006, F007, F012

#### 6.6.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| recording_timer | Timer Display | string (HH:MM:SS) | — | 00:00:00 | — | 녹음 경과 시간 |
| waveform | Audio Waveform | canvas/SVG | — | — | — | 실시간 음파 시각화 |
| recording_status | Badge | enum | — | "recording" | — | 녹음 중 / 일시정지 / 완료 |
| realtime_transcript | Scrollable Text Area | TranscriptChunk[] | — | — | — | 실시간 STT 결과 스트리밍 표시 (화자 라벨 + 텍스트) |
| btn_pause | Button | — | — | — | — | 녹음 일시정지 |
| btn_resume | Button | — | — | — | — | 녹음 재개 (일시정지 상태에서만) |
| btn_stop | Button (Danger) | — | — | — | — | 녹음 종료 |
| participant_indicator | Avatar List | string[] | — | — | — | 사전 등록 참석자 표시 |
| connection_status | Indicator | enum | — | "connected" | — | WebSocket 연결 상태 |

#### 6.6.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 진입 | 마이크 권한 허용, Meeting 생성 완료 | WebSocket 연결, MediaRecorder 시작, 타이머 시작, 음파 표시 | 녹음 + 실시간 STT 시작 | WS 연결 실패 → 재연결 3회 시도 → 실패 시 안내 | E006 |
| 오디오 스트림 수신 (지속) | WS 연결 | realtime_transcript에 텍스트 청크 append, 자동 스크롤 | — | — | — |
| btn_pause 클릭 | recording 상태 | 타이머 정지, 음파 정지, status → "paused" | — | — | — |
| btn_resume 클릭 | paused 상태 | 타이머 재개, 음파 재개, status → "recording" | — | — | — |
| btn_stop 클릭 | recording/paused 상태 | 확인 모달 표시 → 확인 시 녹음 종료, 파일 업로드, WS 종료 → /meetings/:id 이동 | "녹음이 저장되었습니다. STT 처리를 시작합니다." 토스트 | 저장 실패 에러 | E006 |
| WS 연결 끊김 | — | connection_status → "reconnecting", 재연결 시도 | 자동 재연결 성공 | 3회 실패 시 "연결이 끊어졌습니다. 녹음은 로컬에 보관됩니다." 안내 | E006 |
| 브라우저 탭 닫기/이탈 시도 | recording 상태 | beforeunload 경고 "녹음이 진행 중입니다. 페이지를 나가시겠습니까?" | — | — | — |

#### 6.6.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| wss://api/.../meetings/:meetingId/recording/stream | WebSocket | binary audio chunks (PCM 16kHz) | { type: "transcript", speaker_id, text, timestamp, is_final } | Member+ | E001, E002, E006 |
| /api/meetings/:meetingId/recording/stop | POST | { duration_seconds } | { recording_id, status: "uploaded" } | Member+ | E001, E002, E006 |
| /api/meetings/:meetingId/recording/upload | POST (multipart) | 녹음 파일 (Blob) | { recording_id } | Member+ | E001, E002, E006 |

---

### 6.7 트랜스크립트 (/meetings/:id/transcript)

- **목적**: 화자별 STT 결과 확인·편집
- **대상 사용자**: Member, Owner
- **호출 기능**: F009, F011, F013

#### 6.7.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| audio_player | Audio Player | — | — | — | — | 녹음 재생, 구간 클릭 시 해당 세그먼트 하이라이트 |
| processing_status | Progress Bar + Badge | enum | — | — | — | STT 처리 상태 (pending/processing/completed/failed) |
| segment_list | Scrollable List | TranscriptSegment[] | — | — | — | 화자 라벨 + 타임스탬프 + 텍스트 목록 |
| segment_speaker_label | Editable Tag | string | Y | "화자 1" 등 | 1~30자 | 화자 이름 수정 가능 |
| segment_text | Inline Editable Text | string | Y | STT 결과 | 비어있지 않음 | 텍스트 수동 수정 |
| speaker_legend | Color Legend | Speaker[] | — | — | — | 화자별 색상·이름 매핑 |
| btn_edit_speaker_name | Icon Button | — | — | — | — | 화자 표시 이름 일괄 변경 모달 |
| confidence_indicator | Badge per segment | number (0~1) | — | — | — | 신뢰도 낮은 구간(<0.7) 하이라이트 |
| btn_generate_minutes | Button (Primary) | — | — | — | Transcript status=completed/edited | 회의록 생성 트리거 → /meetings/:id/minutes |
| search_in_transcript | Search Input | string | N | — | — | 트랜스크립트 내 키워드 검색·하이라이트 |

#### 6.7.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Meeting 존재, Recording 완료 | Transcript 상태에 따라 분기: completed → 세그먼트 표시, processing → 프로그레스 + 폴링, failed → 재시도 안내 | — | — | E001, E003, E006 |
| processing 상태 진입 | — | 프로그레스 바 + 예상 소요시간 표시, 5초 간격 폴링 | 완료 시 세그먼트 렌더링 | 실패 시 "변환에 실패했습니다. 다시 시도해주세요" + 재시도 버튼 | E006 |
| segment_text 클릭 | completed/edited 상태 | 인라인 편집 모드 활성화 | — | — | — |
| segment_text 편집 후 blur/Enter | 텍스트 변경 | 저장 중 인디케이터 → 저장 완료 체크 | 세그먼트 업데이트, is_edited=true 표시 | 저장 실패 토스트 | E004, E006 |
| segment_speaker_label 변경 | — | 드롭다운에서 기존 화자 선택 또는 새 화자 생성 | 라벨 업데이트, 색상 변경 | — | E004 |
| btn_edit_speaker_name 클릭 | — | 화자 이름 일괄 변경 모달: "화자 1" → "김철수" 매핑 | 전체 세그먼트에 반영 | — | E004 |
| audio_player 구간 클릭 | — | 해당 타임스탬프 세그먼트로 스크롤 + 하이라이트 | — | — | — |
| segment_list 세그먼트 클릭 | — | audio_player 해당 시점으로 이동 + 재생 | — | — | — |
| btn_generate_minutes 클릭 | Transcript completed/edited | 확인 모달 → Meeting status → "processing" → /meetings/:id/minutes 이동 | "회의록을 생성하고 있습니다" | — | E006 |
| search_in_transcript 입력 | — | 매칭 세그먼트 하이라이트, 매칭 수 표시, 이전/다음 내비게이션 | — | — | — |

#### 6.7.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/:meetingId/transcript | GET | — | { transcript_id, status, segments: TranscriptSegment[], speakers: Speaker[] } | Member+ | E001, E002, E003, E006 |
| /api/meetings/:meetingId/transcript/status | GET | — | { status, progress_percent, estimated_remaining_seconds } | Member+ | E001, E002, E003 |
| /api/meetings/:meetingId/transcript/segments/:segId | PATCH | { text?, speaker_id? } | { segment: TranscriptSegment } | Member+ | E001, E002, E003, E004, E006 |
| /api/meetings/:meetingId/speakers/:speakerId | PATCH | { display_name } | { speaker: Speaker } | Member+ | E001, E002, E003, E004 |
| /api/meetings/:meetingId/minutes/generate | POST | { prompt_template_id? } | { minutes_id, status: "generating" } | Member+ | E001, E002, E006 |

---

### 6.8 회의록 (/meetings/:id/minutes)

- **목적**: AI 생성 회의록 확인·편집·확정
- **대상 사용자**: Member, Owner
- **호출 기능**: F014, F015, F016, F018

#### 6.8.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| minutes_status | Badge | enum | — | — | — | generating/generated/edited/confirmed |
| generating_indicator | Skeleton + Progress | — | — | — | — | LLM 생성 중 표시 |
| summary_section | Rich Text Editor | string (markdown) | — | LLM 생성 결과 | — | 회의 요약 |
| action_items_section | Editable List | ActionItem[] | — | LLM 추출 결과 | — | 액션아이템: 담당자, 내용, 기한 |
| action_item_assignee | Text Input | string | N | — | — | 담당자 이름 |
| action_item_content | Text Input | string | Y | — | — | 액션 내용 |
| action_item_due_date | Date Picker | date | N | — | — | 마감일 |
| decisions_section | Editable List | Decision[] | — | LLM 추출 결과 | — | 결정사항 목록 |
| key_topics_section | Tag List | string[] | — | LLM 추출 결과 | — | 핵심 주제 태그 |
| btn_regenerate | Button (Secondary) | — | — | — | — | 회의록 재생성 |
| regenerate_instruction | Textarea | string | N | — | 최대 300자 | 재생성 시 추가 지시사항 |
| btn_confirm | Button (Primary) | — | — | — | generated/edited 상태 | 회의록 최종 확정 |
| btn_export | Dropdown Button | — | — | — | generated/edited/confirmed | PDF / Markdown 내보내기 |
| btn_back_to_transcript | Link Button | — | — | — | — | 트랜스크립트로 이동 |

#### 6.8.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Minutes 존재 | 상태 분기: generating → 스켈레톤 + 폴링, generated/edited → 내용 표시, confirmed → 읽기전용 배지 | — | — | E001, E003 |
| generating 상태 | — | 스켈레톤 UI + 3초 간격 폴링 | 완료 시 내용 렌더링 + "회의록이 생성되었습니다" 토스트 | 실패 시 재시도 안내 | E006 |
| summary/action_items/decisions 편집 | generated/edited 상태 | 인라인 편집, 자동 저장 (debounce 1초) | 저장 완료 인디케이터 | 저장 실패 토스트 | E004, E006 |
| action_item 추가/삭제 | — | 리스트 아이템 추가/제거 | — | — | — |
| btn_regenerate 클릭 | generated/edited 상태 | 확인 모달 "기존 내용이 덮어씌워집니다. 계속하시겠습니까?" → 확인 시 재생성 | status → generating → 폴링 | — | E006 |
| btn_confirm 클릭 | generated/edited 상태 | 확인 모달 "확정 후에도 편집 가능합니다." → 확인 시 status → confirmed | "회의록이 확정되었습니다" 토스트 | — | E006 |
| btn_export 클릭 | generated+ 상태 | 형식 선택 드롭다운 → 선택 시 파일 다운로드 | 다운로드 시작 | 생성 실패 토스트 | E006 |

#### 6.8.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/:meetingId/minutes | GET | — | { minutes_id, status, summary, action_items, decisions, key_topics, created_at, updated_at } | Member+ | E001, E002, E003 |
| /api/meetings/:meetingId/minutes/status | GET | — | { status, progress_percent } | Member+ | E001, E002, E003 |
| /api/meetings/:meetingId/minutes | PATCH | { summary?, action_items?, decisions?, key_topics? } | { minutes: Minutes } | Member+ | E001, E002, E004, E006 |
| /api/meetings/:meetingId/minutes/regenerate | POST | { instruction? } | { minutes_id, status: "generating" } | Member+ | E001, E002, E006 |
| /api/meetings/:meetingId/minutes/confirm | POST | — | { status: "confirmed" } | Member+ | E001, E002, E006 |
| /api/meetings/:meetingId/minutes/export | GET | ?format=pdf\|markdown | binary file | Member+ | E001, E002, E003, E006 |

---

### 6.9 회의 상세 (/meetings/:id)

- **목적**: 회의 메타정보·녹음 재생·트랜스크립트·회의록 통합 뷰
- **대상 사용자**: Member, Owner
- **호출 기능**: F009, F011, F014, F017

#### 6.9.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| meeting_title | Heading (Editable) | string | Y | — | 1~100자 | 클릭 시 인라인 편집 |
| meeting_status | Badge | enum | — | — | — | created~archived 상태 |
| meeting_date | Text | datetime | — | — | — | 회의 일시 |
| duration | Text | string (HH:MM:SS) | — | — | — | 녹음 길이 |
| participant_names | Tag List (Editable) | string[] | N | — | — | 참석자 |
| description | Text (Editable) | string | N | — | 최대 500자 | 회의 설명 |
| tab_navigator | Tab Bar | enum | — | "overview" | — | overview / transcript / minutes |
| overview_tab | Section | — | — | — | — | 오디오 플레이어 + 처리 상태 요약 + 핵심 정보 |
| transcript_tab | Section | — | — | — | — | 6.7 트랜스크립트 축약 뷰 (전체 보기 링크) |
| minutes_tab | Section | — | — | — | — | 6.8 회의록 축약 뷰 (전체 보기 링크) |
| audio_player | Audio Player | — | — | — | — | 녹음 파일 재생 |
| processing_pipeline | Step Indicator | — | — | — | — | 업로드 → STT → 화자분리 → 회의록 생성 진행 상태 |
| btn_delete_meeting | Button (Danger) | — | — | — | — | 회의 삭제 |
| btn_archive | Button (Secondary) | — | — | — | confirmed 상태 | 회의 아카이브 |

#### 6.9.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Meeting 존재 | 메타정보 + 처리 파이프라인 상태 표시 | — | 404 시 "회의를 찾을 수 없습니다" | E001, E003 |
| processing_pipeline 진행 중 | — | 해당 단계 로딩 인디케이터, 5초 폴링 | 단계 완료 시 다음 단계 활성화 | 실패 시 해당 단계 에러 + 재시도 버튼 | E006 |
| tab 전환 | — | 해당 탭 콘텐츠 로딩 | — | — | — |
| meeting_title 편집 | — | 인라인 편집 → blur 시 자동 저장 | 저장 완료 | — | E004, E006 |
| btn_delete_meeting 클릭 | — | 확인 모달 "회의와 관련된 모든 데이터(녹음, 트랜스크립트, 회의록)가 삭제됩니다." | /meetings 이동 + "삭제되었습니다" 토스트 | — | E006 |
| btn_archive 클릭 | confirmed 상태 | status → archived | "아카이브되었습니다" 토스트 | — | E006 |

#### 6.9.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/:meetingId | GET | — | { meeting: Meeting (full), recording: Recording, transcript_status, minutes_status } | Member+ | E001, E002, E003 |
| /api/meetings/:meetingId | PATCH | { title?, description?, participant_names?, meeting_date? } | { meeting: Meeting } | Member+ | E001, E002, E004 |
| /api/meetings/:meetingId | DELETE | — | { success: true } | Owner+ (또는 created_by 본인) | E001, E002, E003 |
| /api/meetings/:meetingId/archive | POST | — | { status: "archived" } | Member+ | E001, E002 |
| /api/meetings/:meetingId/recording/stream-url | GET | — | { stream_url, expires_at } | Member+ | E001, E002, E003 |
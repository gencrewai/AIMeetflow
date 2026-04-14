---

# PART 2: 데이터 아키텍처, API 설계, 파이프라인, 배포, 모니터링

---

## 6. 데이터 아키텍처

### 6.1 Prisma Schema (전체)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─────────────────────────────────────
// User & Auth
// ─────────────────────────────────────

model User {
  id             String   @id @default(uuid()) @db.Uuid
  email          String   @unique @db.VarChar(255)
  name           String   @db.VarChar(50)
  passwordHash   String?  @map("password_hash") @db.VarChar(255)
  oauthProvider  String?  @map("oauth_provider") @db.VarChar(20) // "google" | null
  oauthId        String?  @map("oauth_id") @db.VarChar(255)
  avatarUrl      String?  @map("avatar_url") @db.VarChar(500)
  isAdmin        Boolean  @default(false) @map("is_admin")
  status         UserStatus @default(ACTIVE)
  lastLoginAt    DateTime?  @map("last_login_at")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  memberships    WorkspaceMember[]
  meetings       Meeting[]         @relation("CreatedBy")
  auditLogs      AuditLog[]

  @@index([email])
  @@index([status])
  @@map("users")
}

enum UserStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

model RefreshToken {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  token     String   @unique @db.VarChar(500)
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("refresh_tokens")
}

// ─────────────────────────────────────
// Workspace & Members
// ─────────────────────────────────────

model Workspace {
  id        String   @id @default(uuid()) @db.Uuid
  name      String   @db.VarChar(50)
  slug      String   @unique @db.VarChar(30)
  ownerId   String   @map("owner_id") @db.Uuid
  status    WorkspaceStatus @default(ACTIVE)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  members       WorkspaceMember[]
  meetings      Meeting[]
  subscription  Subscription?
  usageLogs     UsageLog[]
  invitations   Invitation[]

  @@index([ownerId])
  @@index([slug])
  @@map("workspaces")
}

enum WorkspaceStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

model WorkspaceMember {
  id          String   @id @default(uuid()) @db.Uuid
  workspaceId String   @map("workspace_id") @db.Uuid
  userId      String   @map("user_id") @db.Uuid
  role        MemberRole @default(MEMBER)
  status      MemberStatus @default(ACTIVE)
  joinedAt    DateTime @default(now()) @map("joined_at")

  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, userId])
  @@index([workspaceId])
  @@index([userId])
  @@map("workspace_members")
}

enum MemberRole {
  MEMBER
  OWNER
}

enum MemberStatus {
  ACTIVE
  REMOVED
}

model Invitation {
  id          String   @id @default(uuid()) @db.Uuid
  workspaceId String   @map("workspace_id") @db.Uuid
  email       String   @db.VarChar(255)
  role        MemberRole @default(MEMBER)
  token       String   @unique @db.VarChar(255)
  expiresAt   DateTime @map("expires_at")
  acceptedAt  DateTime? @map("accepted_at")
  createdAt   DateTime @default(now()) @map("created_at")

  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, email])
  @@index([token])
  @@map("invitations")
}

// ─────────────────────────────────────
// Meeting
// ─────────────────────────────────────

model Meeting {
  id               String   @id @default(uuid()) @db.Uuid
  workspaceId      String   @map("workspace_id") @db.Uuid
  title            String   @db.VarChar(100)
  description      String?  @db.VarChar(500)
  createdBy        String   @map("created_by") @db.Uuid
  meetingDate      DateTime? @map("meeting_date")
  durationSeconds  Int?     @map("duration_seconds")
  participantNames String[] @map("participant_names") @db.VarChar(30)
  language         String   @default("ko") @db.VarChar(5)
  status           MeetingStatus @default(CREATED)
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")

  workspace   Workspace    @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  creator     User         @relation("CreatedBy", fields: [createdBy], references: [id])
  recording   Recording?
  transcript  Transcript?
  speakers    Speaker[]
  minutes     Minutes?
  usageLogs   UsageLog[]

  @@index([workspaceId, createdAt(sort: Desc)])
  @@index([workspaceId, status])
  @@index([createdBy])
  @@map("meetings")
}

enum MeetingStatus {
  CREATED
  RECORDING
  PROCESSING
  TRANSCRIBED
  SUMMARIZED
  CONFIRMED
  ARCHIVED
}

// ─────────────────────────────────────
// Recording
// ─────────────────────────────────────

model Recording {
  id              String   @id @default(uuid()) @db.Uuid
  meetingId       String   @unique @map("meeting_id") @db.Uuid
  fileUrl         String?  @map("file_url") @db.VarChar(1000)
  fileSizeBytes   BigInt?  @map("file_size_bytes")
  format          String?  @db.VarChar(10) // mp3, wav, m4a, webm
  durationSeconds Int?     @map("duration_seconds")
  sampleRate      Int?     @map("sample_rate")
  channels        Int?     @default(1)
  status          RecordingStatus @default(UPLOADING)
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  meeting         Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)

  @@index([status])
  @@map("recordings")
}

enum RecordingStatus {
  UPLOADING
  UPLOADED
  PROCESSING
  COMPLETED
  FAILED
}

// ─────────────────────────────────────
// Transcript & Segments
// ─────────────────────────────────────

model Transcript {
  id        String   @id @default(uuid()) @db.Uuid
  meetingId String   @unique @map("meeting_id") @db.Uuid
  language  String   @db.VarChar(5)
  fullText  String?  @map("full_text") // 전체 텍스트 (검색용, 세그먼트 결합)
  wordCount Int?     @map("word_count")
  status    TranscriptStatus @default(PENDING)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  meeting   Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  segments  TranscriptSegment[]

  @@index([status])
  @@map("transcripts")
}

enum TranscriptStatus {
  PENDING
  PROCESSING
  COMPLETED
  EDITED
  FAILED
}

model TranscriptSegment {
  id           String   @id @default(uuid()) @db.Uuid
  transcriptId String   @map("transcript_id") @db.Uuid
  speakerId    String?  @map("speaker_id") @db.Uuid
  speakerLabel String?  @map("speaker_label") @db.VarChar(30)
  startTime    Float    @map("start_time")  // 초 단위 (소수점)
  endTime      Float    @map("end_time")
  text         String
  confidence   Float?   // 0.0 ~ 1.0
  isEdited     Boolean  @default(false) @map("is_edited")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  transcript   Transcript @relation(fields: [transcriptId], references: [id], onDelete: Cascade)
  speaker      Speaker?   @relation(fields: [speakerId], references: [id])

  @@index([transcriptId, startTime])
  @@index([speakerId])
  @@map("transcript_segments")
}

model Speaker {
  id              String   @id @default(uuid()) @db.Uuid
  meetingId       String   @map("meeting_id") @db.Uuid
  label           String   @db.VarChar(30) // "화자 1", "화자 2"
  displayName     String?  @map("display_name") @db.VarChar(50) // 사용자 매핑 이름
  voiceProfileRef String?  @map("voice_profile_ref") @db.VarChar(255) // Phase 2: 음성 프로필
  colorIndex      Int      @default(0) @map("color_index") // UI 색상 인덱스
  createdAt       DateTime @default(now()) @map("created_at")

  meeting         Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  segments        TranscriptSegment[]

  @@index([meetingId])
  @@map("speakers")
}

// ─────────────────────────────────────
// Minutes
// ─────────────────────────────────────

model Minutes {
  id               String   @id @default(uuid()) @db.Uuid
  meetingId        String   @unique @map("meeting_id") @db.Uuid
  summary          String?
  actionItems      Json?    @map("action_items")  // ActionItem[]
  decisions        Json?    // Decision[]
  keyTopics        Json?    @map("key_topics")     // string[]
  rawLlmResponse   String?  @map("raw_llm_response")
  promptTemplateId String?  @map("prompt_template_id") @db.VarChar(50)
  regenerateCount  Int      @default(0) @map("regenerate_count")
  status           MinutesStatus @default(PENDING)
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")

  meeting          Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  versions         MinutesVersion[]

  @@index([status])
  @@map("minutes")
}

enum MinutesStatus {
  PENDING
  GENERATING
  GENERATED
  EDITED
  CONFIRMED
}

model MinutesVersion {
  id        String   @id @default(uuid()) @db.Uuid
  minutesId String   @map("minutes_id") @db.Uuid
  version   Int
  summary   String?
  actionItems Json?  @map("action_items")
  decisions   Json?
  keyTopics   Json?  @map("key_topics")
  createdAt DateTime @default(now()) @map("created_at")

  minutes   Minutes  @relation(fields: [minutesId], references: [id], onDelete: Cascade)

  @@unique([minutesId, version])
  @@map("minutes_versions")
}

// ─────────────────────────────────────
// Subscription & Billing
// ─────────────────────────────────────

model Subscription {
  id                   String   @id @default(uuid()) @db.Uuid
  workspaceId          String   @unique @map("workspace_id") @db.Uuid
  plan                 PlanType @default(FREE)
  status               SubscriptionStatus @default(TRIAL)
  stripeCustomerId     String?  @map("stripe_customer_id") @db.VarChar(255)
  stripeSubscriptionId String?  @map("stripe_subscription_id") @db.VarChar(255)
  currentPeriodStart   DateTime? @map("current_period_start")
  currentPeriodEnd     DateTime? @map("current_period_end")
  canceledAt           DateTime? @map("canceled_at")
  createdAt            DateTime @default(now()) @map("created_at")
  updatedAt            DateTime @updatedAt @map("updated_at")

  workspace            Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@index([stripeCustomerId])
  @@index([status])
  @@map("subscriptions")
}

enum PlanType {
  FREE
  PRO
}

enum SubscriptionStatus {
  TRIAL
  ACTIVE
  PAST_DUE
  CANCELED
}

// ─────────────────────────────────────
// Usage & Audit
// ─────────────────────────────────────

model UsageLog {
  id            String   @id @default(uuid()) @db.Uuid
  workspaceId   String   @map("workspace_id") @db.Uuid
  meetingId     String?  @map("meeting_id") @db.Uuid
  type          UsageType
  consumedUnits Float    @map("consumed_units") // 초, 토큰 등
  costEstimate  Float?   @map("cost_estimate")  // USD
  createdAt     DateTime @default(now()) @map("created_at")

  workspace     Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  meeting       Meeting?  @relation(fields: [meetingId], references: [id])

  @@index([workspaceId, createdAt])
  @@index([workspaceId, type, createdAt])
  @@map("usage_logs")
}

enum UsageType {
  RECORDING
  STT
  DIARIZATION
  LLM
}

model AuditLog {
  id         String   @id @default(uuid()) @db.Uuid
  userId     String?  @map("user_id") @db.Uuid
  action     String   @db.VarChar(50)  // "login", "meeting.create", "minutes.confirm", etc.
  resource   String   @db.VarChar(50)  // "user", "meeting", "transcript", etc.
  resourceId String?  @map("resource_id") @db.Uuid
  detail     Json?    // { before: {}, after: {}, ip, userAgent }
  ipAddress  String?  @map("ip_address") @db.VarChar(45)
  userAgent  String?  @map("user_agent") @db.VarChar(500)
  createdAt  DateTime @default(now()) @map("created_at")

  user       User?    @relation(fields: [userId], references: [id])

  @@index([userId, createdAt])
  @@index([resource, resourceId])
  @@index([action, createdAt])
  @@map("audit_logs")
}

// ─────────────────────────────────────
// System Settings
// ─────────────────────────────────────

model SystemSetting {
  key       String   @id @db.VarChar(100)
  value     Json
  updatedBy String?  @map("updated_by") @db.Uuid
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("system_settings")
}
```

### 6.2 ERD 관계도 (텍스트)

```
User ─────────┐
  │            │ 1:N
  │ 1:N        │
  ▼            ▼
WorkspaceMember ◄──── Workspace
  (N:1 User)          │
  (N:1 Workspace)     │ 1:N         1:1
                      ├───────► Meeting ◄──── Recording
                      │           │
                      │           │ 1:N        1:1
                      │           ├───────► Speaker
                      │           │
                      │           │ 1:1
                      │           ├───────► Transcript ──── 1:N ──► TranscriptSegment
                      │           │                                    │
                      │           │ 1:1                    N:1 ───────┘
                      │           └───────► Minutes ──── 1:N ──► MinutesVersion
                      │
                      │ 1:1
                      ├───────► Subscription
                      │
                      │ 1:N
                      └───────► UsageLog

User ── 1:N ──► AuditLog

SystemSetting (독립, 키-값)
Invitation (Workspace 1:N)
RefreshToken (User 1:N)
```

### 6.3 인덱스 전략

| 테이블 | 인덱스 | 용도 | 타입 |
|--------|--------|------|------|
| meetings | (workspace_id, created_at DESC) | 대시보드 최신 회의 목록 | Composite B-tree |
| meetings | (workspace_id, status) | 상태별 필터 | Composite B-tree |
| transcript_segments | (transcript_id, start_time) | 시간순 세그먼트 조회 | Composite B-tree |
| usage_logs | (workspace_id, type, created_at) | 유형별 사용량 집계 | Composite B-tree |
| audit_logs | (action, created_at) | 관리자 감사 조회 | Composite B-tree |
| transcripts.full_text | GIN (tsvector) | 전문검색 (PostgreSQL FTS) | GIN |
| minutes.summary | GIN (tsvector) | 전문검색 | GIN |

### 6.4 전문검색 설정 (PostgreSQL FTS)

```sql
-- 한국어 전문검색을 위한 설정
-- pg_trgm 확장 + tsvector 조합

ALTER TABLE transcripts ADD COLUMN search_vector tsvector;
ALTER TABLE minutes ADD COLUMN search_vector tsvector;

-- 트리거: transcript 업데이트 시 search_vector 갱신
CREATE OR REPLACE FUNCTION update_transcript_search()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', COALESCE(NEW.full_text, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_transcript_search
  BEFORE INSERT OR UPDATE OF full_text ON transcripts
  FOR EACH ROW EXECUTE FUNCTION update_transcript_search();

-- 인덱스
CREATE INDEX idx_transcripts_search ON transcripts USING GIN(search_vector);
CREATE INDEX idx_minutes_search ON minutes USING GIN(search_vector);

-- 검색 쿼리 예시 (pg_trgm을 사용한 유사 검색 + tsvector 조합)
-- Phase 2에서 OpenSearch로 마이그레이션 검토
```

---

## 7. API 설계 규칙

### 7.1 공통 규칙

| 항목 | 규칙 |
|------|------|
| Base URL | `https://api.meetingai.com/v1` |
| 버전 관리 | URL path prefix (`/v1/`) |
| 인증 | `Authorization: Bearer {access_token}` |
| Content-Type | `application/json` (파일 업로드 제외) |
| 날짜 형식 | ISO 8601 (`2025-01-15T09:30:00Z`) |
| ID 형식 | UUID v4 |
| 페이지네이션 | `?page=1&size=20` (offset) / `?cursor={id}&size=20` (cursor) |
| 정렬 | `?sort=created_at:desc` |
| 필터 | `?status=ACTIVE&plan=PRO` |
| 에러 응답 | 10.3 에러 응답 공통 포맷 (기획 문서 참조) |
| Rate Limit 헤더 | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| Correlation ID | `X-Correlation-Id` (요청/응답 공통, 로그 추적) |
| Idempotency | `Idempotency-Key` 헤더 (POST 요청 중 결제·생성 계열) |

### 7.2 응답 포맷

```typescript
// 성공 응답 (단일)
{
  "data": { ... },
  "meta": {
    "timestamp": "2025-01-15T09:30:00Z",
    "trace_id": "abc-123"
  }
}

// 성공 응답 (목록)
{
  "data": [ ... ],
  "meta": {
    "total": 150,
    "page": 1,
    "size": 20,
    "timestamp": "2025-01-15T09:30:00Z",
    "trace_id": "abc-123"
  }
}

// 에러 응답
{
  "error": {
    "code": "E004",
    "message": "입력 정보를 확인해주세요",
    "details": [
      { "field": "email", "reason": "이메일 형식이 올바르지 않습니다" }
    ],
    "retry": false,
    "timestamp": "2025-01-15T09:30:00Z",
    "trace_id": "abc-123"
  }
}
```

### 7.3 API 엔드포인트 전체 목록

| Method | Path | 기능 | 인증 | Idempotent |
|--------|------|------|------|------------|
| **Auth** | | | | |
| POST | /v1/auth/signup | 회원가입 | Public | Idempotency-Key |
| POST | /v1/auth/login | 로그인 | Public | — |
| POST | /v1/auth/refresh | 토큰 갱신 | Refresh Token | — |
| POST | /v1/auth/oauth/google | Google OAuth | Public | — |
| GET | /v1/auth/check-email | 이메일 중복 확인 | Public | — |
| POST | /v1/auth/logout | 로그아웃 | Bearer | — |
| **User** | | | | |
| GET | /v1/user/profile | 프로필 조회 | Bearer | — |
| PATCH | /v1/user/profile | 프로필 수정 | Bearer | — |
| PUT | /v1/user/password | 비밀번호 변경 | Bearer | — |
| POST | /v1/user/avatar | 아바타 업로드 | Bearer | — |
| DELETE | /v1/user/account | 계정 탈퇴 | Bearer | — |
| GET | /v1/user/workspaces | 소속 워크스페이스 목록 | Bearer | — |
| **Workspace** | | | | |
| POST | /v1/workspaces | 워크스페이스 생성 | Bearer | Idempotency-Key |
| GET | /v1/workspaces/:wsId | 워크스페이스 조회 | Bearer (Member+) | — |
| PATCH | /v1/workspaces/:wsId | 워크스페이스 수정 | Bearer (Owner) | — |
| DELETE | /v1/workspaces/:wsId | 워크스페이스 삭제 | Bearer (Owner) | — |
| **Workspace Members** | | | | |
| POST | /v1/workspaces/:wsId/members/invite | 멤버 초대 | Bearer (Owner) | Idempotency-Key |
| GET | /v1/workspaces/:wsId/members | 멤버 목록 | Bearer (Member+) | — |
| PATCH | /v1/workspaces/:wsId/members/:memberId/role | 역할 변경 | Bearer (Owner) | — |
| DELETE | /v1/workspaces/:wsId/members/:memberId | 멤버 제거 | Bearer (Owner) | — |
| POST | /v1/invitations/:token/accept | 초대 수락 | Bearer | — |
| **Meeting** | | | | |
| POST | /v1/workspaces/:wsId/meetings | 회의 생성 | Bearer (Member+) | Idempotency-Key |
| GET | /v1/workspaces/:wsId/meetings | 회의 목록 (검색·필터) | Bearer (Member+) | — |
| GET | /v1/meetings/:meetingId | 회의 상세 | Bearer (Member+) | — |
| PATCH | /v1/meetings/:meetingId | 회의 수정 | Bearer (Member+) | — |
| DELETE | /v1/meetings/:meetingId | 회의 삭제 | Bearer (Owner / 생성자) | — |
| POST | /v1/meetings/:meetingId/archive | 아카이브 | Bearer (Member+) | — |
| **Recording** | | | | |
| GET | /v1/meetings/:meetingId/recording/presigned | 업로드 URL 발급 | Bearer (Member+) | — |
| POST | /v1/meetings/:meetingId/recording/upload-complete | 업로드 완료 콜백 | Bearer (Member+) | — |
| POST | /v1/meetings/:meetingId/recording/start | 실시간 녹음 시작 (WS URL 발급) | Bearer (Member+) | — |
| POST | /v1/meetings/:meetingId/recording/stop | 녹음 종료 | Bearer (Member+) | — |
| GET | /v1/meetings/:meetingId/recording/stream-url | 재생 URL 발급 | Bearer (Member+) | — |
| **Transcript** | | | | |
| GET | /v1/meetings/:meetingId/transcript | 트랜스크립트 조회 | Bearer (Member+) | — |
| GET | /v1/meetings/:meetingId/transcript/status | 처리 상태 조회 | Bearer (Member+) | — |
| PATCH | /v1/meetings/:meetingId/transcript/segments/:segId | 세그먼트 수정 | Bearer (Member+) | — |
| PATCH | /v1/meetings/:meetingId/speakers/:speakerId | 화자 이름 수정 | Bearer (Member+) | — |
| POST | /v1/meetings/:meetingId/transcript/retry | STT 재처리 | Bearer (Member+) | — |
| **Minutes** | | | | |
| POST | /v1/meetings/:meetingId/minutes/generate | 회의록 생성 | Bearer (Member+) | Idempotency-Key |
| GET | /v1/meetings/:meetingId/minutes | 회의록 조회 | Bearer (Member+) | — |
| GET | /v1/meetings/:meetingId/minutes/status | 생성 상태 조회 | Bearer (Member+) | — |
| PATCH | /v1/meetings/:meetingId/minutes | 회의록 수정 | Bearer (Member+) | — |
| POST | /v1/meetings/:meetingId/minutes/regenerate | 재생성 | Bearer (Member+) | Idempotency-Key |
| POST | /v1/meetings/:meetingId/minutes/confirm | 확정 | Bearer (Member+) | — |
| GET | /v1/meetings/:meetingId/minutes/export | 내보내기 (PDF/MD) | Bearer (Member+) | — |
| **Billing** | | | | |
| GET | /v1/workspaces/:wsId/subscription | 구독 조회 | Bearer (Member+) | — |
| POST | /v1/workspaces/:wsId/subscription/checkout | 업그레이드 Checkout | Bearer (Owner) | Idempotency-Key |
| POST | /v1/workspaces/:wsId/subscription/downgrade | 다운그레이드 | Bearer (Owner) | — |
| POST | /v1/workspaces/:wsId/subscription/cancel | 구독 취소 | Bearer (Owner) | — |
| GET | /v1/workspaces/:wsId/subscription/portal | 결제수단 관리 | Bearer (Owner) | — |
| GET | /v1/workspaces/:wsId/usage | 사용량 조회 | Bearer (Member+) | — |
| GET | /v1/workspaces/:wsId/payments | 결제 내역 | Bearer (Owner) | — |
| **Webhook** | | | | |
| POST | /v1/webhooks/stripe | Stripe Webhook 수신 | Stripe Signature | — |
| **Admin** | | | | |
| GET | /v1/admin/dashboard/stats | 대시보드 통계 | Bearer (Admin) | — |
| GET | /v1/admin/dashboard/charts | 대시보드 차트 | Bearer (Admin) | — |
| GET | /v1/admin/dashboard/errors | 최근 에러 목록 | Bearer (Admin) | — |
| GET | /v1/admin/workspaces | 워크스페이스 목록 | Bearer (Admin) | — |
| GET | /v1/admin/workspaces/:wsId | 워크스페이스 상세 | Bearer (Admin) | — |
| POST | /v1/admin/workspaces/:wsId/suspend | 정지 | Bearer (Admin) | — |
| POST | /v1/admin/workspaces/:wsId/activate | 활성화 | Bearer (Admin) | — |
| DELETE | /v1/admin/workspaces/:wsId | 삭제 | Bearer (Admin) | — |
| GET | /v1/admin/users | 사용자 목록 | Bearer (Admin) | — |
| GET | /v1/admin/users/:userId | 사용자 상세 | Bearer (Admin) | — |
| POST | /v1/admin/users/:userId/suspend | 정지 | Bearer (Admin) | — |
| POST | /v1/admin/users/:userId/activate | 활성화 | Bearer (Admin) | — |
| DELETE | /v1/admin/users/:userId | 삭제 | Bearer (Admin) | — |
| GET | /v1/admin/usage/summary | 전체 사용량 | Bearer (Admin) | — |
| GET | /v1/admin/usage/daily | 일별 상세 | Bearer (Admin) | — |
| GET | /v1/admin/usage/top-workspaces | 상위 워크스페이스 | Bearer (Admin) | — |
| GET | /v1/admin/usage/subscriptions | 구독 현황 | Bearer (Admin) | — |
| GET | /v1/admin/settings | 시스템 설정 조회 | Bearer (Admin) | — |
| PUT | /v1/admin/settings | 시스템 설정 수정 | Bearer (Admin) | — |
| POST | /v1/admin/settings/reset | 설정 초기화 | Bearer (Admin) | — |
| **WebSocket** | | | | |
| WSS | /v1/ws/recording/:meetingId | 실시간 녹음 + STT 스트리밍 | JWT query param | — |

---

## 8. 실시간 파이프라인 상세

### 8.1 음성 녹음 → STT → 화자 분리 → 회의록 전체 시퀀스

```
User (Browser)          API Server           Queue (Redis)        STT Worker       Diarize Worker     LLM Worker
    │                       │                     │                    │                  │                │
    │── POST /meetings ────▶│                     │                    │                  │                │
    │◀─ { meeting_id } ─────│                     │                    │                  │                │
    │                       │                     │                    │                  │                │
    │── POST /recording/    │                     │                    │                  │                │
    │   presigned ─────────▶│                     │                    │                  │                │
    │◀─ { upload_url } ─────│                     │                    │                  │                │
    │                       │                     │                    │                  │                │
    │── PUT upload_url ─────────────────────────────────────▶ S3       │                  │                │
    │◀─ 200 ─────────────────────────────────────────────────          │                  │                │
    │                       │                     │                    │                  │                │
    │── POST /recording/    │                     │                    │                  │                │
    │   upload-complete ───▶│                     │                    │                  │                │
    │                       │── Meeting.status     │                    │                  │                │
    │                       │   = PROCESSING       │                    │                  │                │
    │                       │── enqueue(stt) ─────▶│                    │                  │                │
    │◀─ { status } ─────────│                     │                    │                  │                │
    │                       │                     │                    │                  │                │
    │   (polling /status)   │                     │── dequeue(stt) ───▶│                  │                │
    │                       │                     │                    │                  │                │
    │                       │                     │                    │── S3 download     │                │
    │                       │                     │                    │── chunk split     │                │
    │                       │                     │                    │── Whisper API x N │                │
    │                       │                     │                    │── merge segments  │                │
    │                       │                     │                    │── DB write        │                │
    │                       │                     │                    │                  │                │
    │                       │                     │◀─ enqueue(diarize)─│                  │                │
    │                       │                     │                    │                  │                │
    │                       │                     │── dequeue ─────────────────────────▶  │                │
    │                       │                     │                    │                  │                │
    │                       │                     │                    │           pyannote│                │
    │                       │                     │                    │           speaker │                │
    │                       │                     │                    │           mapping │                │
    │                       │                     │                    │                  │                │
    │                       │                     │                    │    Meeting.status │                │
    │                       │                     │                    │    = TRANSCRIBED  │                │
    │                       │                     │◀─ done ────────────────────────────── │                │
    │                       │                     │                    │                  │                │
    │   (polling: TRANSCRIBED detected)           │                    │                  │                │
    │                       │                     │                    │                  │                │
    │── POST /minutes/      │                     │                    │                  │                │
    │   generate ──────────▶│                     │                    │                  │                │
    │                       │── enqueue(llm) ─────▶│                    │                  │                │
    │◀─ { generating } ─────│                     │                    │                  │                │
    │                       │                     │── dequeue ─────────────────────────────────────────▶  │
    │                       │                     │                    │                  │                │
    │                       │                     │                    │                  │     GPT-4o API │
    │                       │                     │                    │                  │     parse JSON │
    │                       │                     │                    │                  │     DB write   │
    │                       │                     │                    │                  │                │
    │                       │                     │                    │                  │  Meeting.status│
    │                       │                     │                    │                  │  = SUMMARIZED  │
    │                       │                     │◀─ done ────────────────────────────────────────────── │
    │                       │                     │                    │                  │                │
    │   (polling: SUMMARIZED detected → minutes 표시)                  │                  │                │
    │                       │                     │                    │                  │                │
```

### 8.2 오디오 전처리 파이프라인

```
Input File (mp3/wav/m4a/webm, max 500MB)
    │
    ▼
┌──────────────────────┐
│ 1. Format Detection  │  magic bytes 검증 (file-type 라이브러리)
│    Security Check    │  확장자 ↔ 실제 포맷 일치 확인
└──────────┬───────────┘
           ▼
┌──────────────────────┐
│ 2. FFmpeg Transcode  │  → WAV (PCM 16-bit, 16kHz, mono)
│    Normalization     │  → 볼륨 정규화 (-16 LUFS)
└──────────┬───────────┘
           ▼
┌──────────────────────┐
│ 3. Metadata Extract  │  duration, sample_rate, channels
└──────────┬───────────┘
           ▼
┌──────────────────────┐
│ 4. VAD (Silero)      │  무음 구간 감지 → 분할 포인트 결정
└──────────┬───────────┘
           ▼
┌──────────────────────┐
│ 5. Chunk Split       │  무음 구간 기반 ≤ 25MB 청크 분할
│                      │  무음 없으면 → 10분 고정 분할
│                      │  각 청크 offset_seconds 기록
└──────────┬───────────┘
           ▼
Output: [ { chunk_url, offset_seconds, duration_seconds } ]
    → S3 임시 저장 (chunks/ 프리픽스, 24h 라이프사이클)
    → STT 병렬 처리 시작
```

### 8.3 Stripe Webhook 처리 플로우

```typescript
// Stripe Webhook Handler
@Post('/webhooks/stripe')
async handleStripeWebhook(@Req() req: RawBodyRequest, @Res() res: Response) {
  const sig = req.headers['stripe-signature'];
  let event: Stripe.Event;
  
  // 1. 서명 검증
  try {
    event = stripe.webhooks.constructEvent(
      req.rawBody, sig, STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send('Webhook signature verification failed');
  }
  
  // 2. 이벤트 타입별 처리
  switch (event.type) {
    case 'checkout.session.completed': {
      // 업그레이드 결제 완료
      const session = event.data.object as Stripe.Checkout.Session;
      await this.handleCheckoutComplete(session);
      break;
    }
    
    case 'invoice.paid': {
      // 정기 결제 성공 (갱신)
      const invoice = event.data.object as Stripe.Invoice;
      await this.handleInvoicePaid(invoice);
      break;
    }
    
    case 'invoice.payment_failed': {
      // 결제 실패
      const invoice = event.data.object as Stripe.Invoice;
      await this.handlePaymentFailed(invoice);
      break;
    }
    
    case 'customer.subscription.updated': {
      // 구독 변경 (다운그레이드 예약 등)
      const subscription = event.data.object as Stripe.Subscription;
      await this.handleSubscriptionUpdated(subscription);
      break;
    }
    
    case 'customer.subscription.deleted': {
      // 구독 최종 취소
      const subscription = event.data.object as Stripe.Subscription;
      await this.handleSubscriptionDeleted(subscription);
      break;
    }
  }
  
  // 3. 감사로그 기록
  await this.auditLog.create({
    action: `stripe.${event.type}`,
    resource: 'subscription',
    detail: { event_id: event.id, type: event.type },
  });
  
  return res.status(200).json({ received: true });
}

// 상태 전이 매핑
// checkout.session.completed → Subscription.status = ACTIVE, plan = PRO
// invoice.paid (recurring)   → Subscription.currentPeriodEnd 갱신
// invoice.payment_failed     → Subscription.status = PAST_DUE
// subscription.deleted       → Subscription.status = CANCELED, plan = FREE
```

---

## 9. CI/CD 파이프라인

### 9.1 GitHub Actions 워크플로우

```yaml
# .github/workflows/deploy.yml

name: Build & Deploy

on:
  push:
    branches: [main, staging]
  pull_request:
    branches: [main]

env:
  AWS_REGION: ap-northeast-2
  ECR_REGISTRY: ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.ap-northeast-2.amazonaws.com

jobs:
  # ─────────────────────────────
  # 1. Lint & Type Check
  # ─────────────────────────────
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check

  # ─────────────────────────────
  # 2. Unit & Integration Tests
  # ─────────────────────────────
  test:
    runs-on: ubuntu-latest
    needs: lint
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: test_db
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports: ['5432:5432']
      redis:
        image: redis:7
        ports: ['6379:6379']
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test_db
      - run: npm run test:unit
      - run: npm run test:integration
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test_db
          REDIS_URL: redis://localhost:6379

  # ─────────────────────────────
  # 3. Build & Push Docker Images
  # ─────────────────────────────
  build:
    runs-on: ubuntu-latest
    needs: test
    if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/staging'
    strategy:
      matrix:
        service: [api-server, ws-server, stt-worker, llm-worker, web-app]
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}
      - uses: aws-actions/amazon-ecr-login@v2
      - run: |
          docker build -f docker/${{ matrix.service }}/Dockerfile \
            -t $ECR_REGISTRY/${{ matrix.service }}:${{ github.sha }} \
            -t $ECR_REGISTRY/${{ matrix.service }}:latest .
          docker push $ECR_REGISTRY/${{ matrix.service }}:${{ github.sha }}
          docker push $ECR_REGISTRY/${{ matrix.service }}:latest

  # ─────────────────────────────
  # 4. DB Migration (Staging/Prod)
  # ─────────────────────────────
  migrate:
    runs-on: ubuntu-latest
    needs: build
    steps:
      - uses: actions/checkout@v4
      - run: npx prisma migrate deploy
        env:
          DATABASE_URL: ${{ secrets[format('{0}_DATABASE_URL', github.ref_name)] }}

  # ─────────────────────────────
  # 5. Deploy to ECS
  # ─────────────────────────────
  deploy:
    runs-on: ubuntu-latest
    needs: migrate
    strategy:
      matrix:
        service: [api-server, ws-server, stt-worker, llm-worker]
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}
      - run: |
          CLUSTER=${{ github.ref_name == 'main' && 'prod' || 'staging' }}-cluster
          aws ecs update-service \
            --cluster $CLUSTER \
            --service ${{ matrix.service }} \
            --force-new-deployment

  # ─────────────────────────────
  # 6. Deploy Frontend (Vercel)
  # ─────────────────────────────
  deploy-web:
    runs-on: ubuntu-latest
    needs: build
    if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/staging'
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: ${{ github.ref_name == 'main' && '--prod' || '' }}
```

### 9.2 Docker 멀티 스테이지 빌드 (API Server 예시)

```dockerfile
# docker/api-server/Dockerfile

# ─── Build Stage ───
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# ─── Production Stage ───
FROM node:20-alpine AS production
WORKDIR /app
RUN apk add --no-cache dumb-init

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package*.json ./

ENV NODE_ENV=production
EXPOSE 3000

USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
```

### 9.3 Diarization Worker Dockerfile (GPU)

```dockerfile
# docker/diarize-worker/Dockerfile

FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y \
    python3 python3-pip ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt

# pyannote 모델 사전 다운로드 (빌드 시)
RUN python3 -c "from pyannote.audio import Pipeline; Pipeline.from_pretrained('pyannote/speaker-diarization-3.1', use_auth_token='${HF_TOKEN}')"

COPY . .

ENV NVIDIA_VISIBLE_DEVICES=all
ENV NVIDIA_DRIVER_CAPABILITIES=compute,utility

CMD ["python3", "worker.py"]
```

---

## 10. 모니터링 & 옵저버빌리티

### 10.1 모니터링 스택

```
┌─────────────────────────────────────────────────────────┐
│                   OBSERVABILITY STACK                     │
│                                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐│
│  │ Sentry    │  │CloudWatch│  │ Grafana   │  │PagerDuty││
│  │ (APM/     │  │ (Logs/   │  │ (Dash-    │  │(Alerting││
│  │  Errors)  │  │  Metrics)│  │  boards)  │  │  On-call││
│  └─────┬────┘  └─────┬────┘  └─────┬────┘  └────┬────┘│
│        │              │             │              │     │
│        └──────────────┼─────────────┼──────────────┘     │
│                       │             │                    │
│              ┌────────▼─────────────▼──────┐             │
│              │    Structured JSON Logs       │             │
│              │    + Correlation ID (trace)   │             │
│              └──────────────────────────────┘             │
└──────────────────────────────────────────────────────────┘
```

### 10.2 핵심 메트릭 & 알람

| 카테고리 | 메트릭 | 임계값 (알람) | 알람 수준 |
|----------|--------|---------------|-----------|
| **API** | 응답 시간 p95 | > 2s (5분 지속) | WARN |
| **API** | 응답 시간 p99 | > 5s (5분 지속) | CRITICAL |
| **API** | 5xx 에러율 | > 1% (5분) | CRITICAL |
| **API** | 4xx 에러율 | > 10% (5분) | WARN |
| **WebSocket** | 활성 연결 수 | > 800 (총 용량 1000) | WARN |
| **WebSocket** | 연결 실패율 | > 5% (5분) | CRITICAL |
| **Queue** | stt-queue 대기 건수 | > 50 (10분 지속) | WARN |
| **Queue** | stt-queue 대기 건수 | > 100 (5분 지속) | CRITICAL |
| **Queue** | diarize-queue 대기 건수 | > 20 (10분 지속) | WARN |
| **Queue** | llm-queue 대기 건수 | > 30 (10분 지속) | WARN |
| **Queue** | Dead Letter 큐 건수 | > 0 | CRITICAL |
| **DB** | CPU 사용률 | > 70% (10분) | WARN |
| **DB** | 연결 수 | > 80% max_connections | WARN |
| **DB** | 슬로우 쿼리 | > 1s, 분당 5회 이상 | WARN |
| **Redis** | 메모리 사용률 | > 80% | WARN |
| **S3** | 총 스토리지 | > 80% 예산 | WARN |
| **외부 API** | Whisper API 에러율 | > 5% (5분) | CRITICAL |
| **외부 API** | GPT-4o API 에러율 | > 5% (5분) | CRITICAL |
| **외부 API** | 일간 API 비용 | > 일 예산 120% | WARN |
| **인프라** | ECS Task 비정상 종료 | > 0 | CRITICAL |
| **비즈니스** | 일간 회의 생성 수 | — (추이 모니터링) | INFO |
| **비즈니스** | STT 평균 처리 시간 | > 녹음 시간의 50% | WARN |

### 10.3 구조화 로그 포맷

```json
{
  "timestamp": "2025-01-15T09:30:15.123Z",
  "level": "info",
  "service": "api-server",
  "trace_id": "abc-123-def-456",
  "user_id": "usr_xxx",
  "workspace_id": "ws_xxx",
  "method": "POST",
  "path": "/v1/meetings/mtg_xxx/minutes/generate",
  "status_code": 202,
  "duration_ms": 156,
  "message": "Minutes generation job enqueued",
  "meta": {
    "meeting_id": "mtg_xxx",
    "job_id": "job_xxx",
    "queue": "llm-queue"
  }
}
```

### 10.4 Grafana 대시보드 구성

| 대시보드 | 패널 | 데이터 소스 |
|----------|------|-------------|
| **API Overview** | RPS, 응답시간 (p50/p95/p99), 에러율, 상태코드 분포 | CloudWatch |
| **Queue Health** | 큐별 대기/처리 중/완료/실패 건수, 처리 시간 분포 | Redis (BullMQ) → CloudWatch Custom Metric |
| **AI Pipeline** | STT 처리 시간, Diarization 시간, LLM 토큰 사용량, 성공/실패율 | CloudWatch Custom Metric |
| **External API Cost** | 일별 Whisper/GPT 비용 추이, 총 비용 | UsageLog → CloudWatch |
| **Infrastructure** | ECS CPU/메모리, RDS 메트릭, Redis 메트릭, S3 스토리지 | CloudWatch |
| **Business** | 일별 회의 수, 가입자 수, 플랜 분포, 이탈률 | PostgreSQL → Grafana PostgreSQL Plugin |

---

## 11. 보안 구현 상세

### 11.1 인증 플로우 시퀀스

```
┌─────────┐         ┌───────────┐        ┌──────────┐       ┌───────┐
│ Browser  │         │ API Server │        │  Redis    │       │  DB    │
└────┬────┘         └─────┬─────┘        └────┬─────┘       └───┬───┘
     │                     │                    │                 │
     │── POST /auth/login ▶│                    │                 │
     │   {email, password}  │                    │                 │
     │                     │── verify password ──────────────────▶│
     │                     │◀─ user record ──────────────────────│
     │                     │                    │                 │
     │                     │── check login attempts ────────────▶│
     │                     │◀─ attempt_count ───────────────────│
     │                     │   (5회 초과 → 429)  │                 │
     │                     │                    │                 │
     │                     │── generate JWT ──▶ │                 │
     │                     │   access (1h)      │                 │
     │                     │   refresh (7d)     │                 │
     │                     │                    │                 │
     │                     │── store refresh ───────────────────▶│
     │                     │   token hash                        │
     │                     │                    │                 │
     │                     │── store session ──▶│                 │
     │                     │   {user_id, ws_id} │                 │
     │                     │                    │                 │
     │◀─ Set-Cookie:       │                    │                 │
     │   refresh_token     │                    │                 │
     │   (httpOnly,secure, │                    │                 │
     │    sameSite=strict)  │                    │                 │
     │                     │                    │                 │
     │◀─ { access_token,   │                    │                 │
     │     user } ─────────│                    │                 │
     │                     │                    │                 │
     │   ... (1시간 후) ...  │                    │                 │
     │                     │                    │                 │
     │── POST /auth/refresh│                    │                 │
     │   Cookie:refresh    │                    │                 │
     │                     │── verify refresh ──────────────────▶│
     │                     │◀─ valid ───────────────────────────│
     │                     │                    │                 │
     │                     │── rotate tokens    │                 │
     │                     │   new access +     │                 │
     │                     │   new refresh      │                 │
     │                     │── invalidate old ──────────────────▶│
     │                     │                    │                 │
     │◀─ new tokens ───────│                    │                 │
```

### 11.2 워크스페이스 스코핑 (IDOR 방지)

```typescript
// guards/ws-member.guard.ts
@Injectable()
export class WsMemberGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user.sub;
    
    // URL path에서 workspaceId 추출 (/workspaces/:wsId/...)
    const wsId = request.params.wsId || request.params.workspaceId;
    
    // meeting 경로인 경우 meeting → workspace 역추적
    if (!wsId && request.params.meetingId) {
      const meeting = await this.prisma.meeting.findUnique({
        where: { id: request.params.meetingId },
        select: { workspaceId: true },
      });
      if (!meeting) throw new NotFoundException('E003');
      request.workspaceId = meeting.workspaceId;
    } else {
      request.workspaceId = wsId;
    }
    
    // 멤버십 확인
    const member = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: request.workspaceId,
          userId,
        },
      },
    });
    
    if (!member || member.status !== 'ACTIVE') {
      throw new ForbiddenException('E002');
    }
    
    request.memberRole = member.role;
    return true;
  }
}
```

### 11.3 파일 업로드 보안

```typescript
// S3 Presigned URL 생성 (서버)
async generatePresignedUrl(meetingId: string, contentType: string) {
  // 1. 허용 형식 검증
  const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/webm'];
  if (!allowedTypes.includes(contentType)) {
    throw new BadRequestException('E102');
  }
  
  // 2. Presigned URL 생성 (30분 만료)
  const key = `recordings/${meetingId}/${uuidv4()}`;
  const command = new PutObjectCommand({
    Bucket: RECORDINGS_BUCKET,
    Key: key,
    ContentType: contentType,
    ServerSideEncryption: 'AES256',
    Metadata: {
      'meeting-id': meetingId,
      'uploaded-by': userId,
    },
    // 최대 파일 크기 제한
    ContentLength: 500 * 1024 * 1024, // 500MB
  });
  
  const url = await getSignedUrl(s3Client, command, { expiresIn: 1800 });
  
  return { upload_url: url, key };
}

// 업로드 완료 콜백 (서버)
async confirmUpload(meetingId: string, key: string) {
  // 1. S3에서 파일 메타데이터 확인
  const head = await s3Client.send(new HeadObjectCommand({
    Bucket: RECORDINGS_BUCKET,
    Key: key,
  }));
  
  // 2. 파일 크기 재검증
  if (head.ContentLength > 500 * 1024 * 1024) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: RECORDINGS_BUCKET, Key: key }));
    throw new BadRequestException('E103');
  }
  
  // 3. Magic bytes 검증 (첫 4KB 다운로드 후 확인)
  const sample = await s3Client.send(new GetObjectCommand({
    Bucket: RECORDINGS_BUCKET,
    Key: key,
    Range: 'bytes=0-4095',
  }));
  const buffer = await streamToBuffer(sample.Body);
  const fileType = await fileTypeFromBuffer(buffer);
  
  if (!fileType || !['audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/webm'].includes(fileType.mime)) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: RECORDINGS_BUCKET, Key: key }));
    throw new BadRequestException('E102');
  }
  
  // 4. Recording 엔티티 업데이트
  // ... (status: UPLOADED)
}
```

### 11.4 Stripe Webhook 보안

```typescript
// Webhook 서명 검증
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

@Post('/webhooks/stripe')
@HttpCode(200)
async handleWebhook(
  @Headers('stripe-signature') signature: string,
  @Body() rawBody: Buffer,
) {
  // 1. 서명 검증 (반드시 raw body 사용)
  let event: Stripe.Event;
  try {
    event = this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    this.logger.warn('Stripe webhook signature failed', { error: err.message });
    throw new BadRequestException('Invalid webhook signature');
  }
  
  // 2. 이벤트 ID 중복 처리 (Idempotency)
  const processed = await this.redis.get(`stripe:event:${event.id}`);
  if (processed) {
    return { received: true, duplicate: true };
  }
  
  // 3. 이벤트 처리
  await this.processEvent(event);
  
  // 4. 처리 완료 기록 (24시간 보관)
  await this.redis.set(`stripe:event:${event.id}`, '1', 'EX', 86400);
  
  return { received: true };
}
```

---

## 12. 성능 전략

### 12.1 캐싱 전략

| 대상 | 캐시 키 패턴 | TTL | 무효화 조건 |
|------|-------------|-----|-------------|
| 사용자 프로필 | `user:{userId}` | 5분 | 프로필 수정 시 |
| 워크스페이스 정보 | `ws:{wsId}` | 5분 | 워크스페이스 수정 시 |
| 멤버십 확인 | `ws-member:{wsId}:{userId}` | 5분 | 멤버 추가/제거 시 |
| 회의 목록 (최근) | `ws:{wsId}:meetings:recent` | 30초 | 회의 생성/삭제 시 |
| 사용량 통계 (현재 월) | `ws:{wsId}:usage:current` | 5분 | UsageLog 생성 시 |
| 관리자 대시보드 통계 | `admin:dashboard:stats` | 1시간 | — (시간 만료) |
| 관리자 일별 차트 | `admin:charts:{date}` | 6시간 | — (시간 만료) |
| 시스템 설정 | `system:settings` | 10분 | 설정 변경 시 |
| Stripe 구독 상태 | `ws:{wsId}:subscription` | 5분 | Webhook 수신 시 |

```typescript
// 캐시 데코레이터 (NestJS)
@Injectable()
export class CacheService {
  constructor(private redis: RedisService) {}
  
  async getOrSet<T>(key: string, ttlSeconds: number, factory: () => Promise<T>): Promise<T> {
    const cached = await this.redis.get(key);
    if (cached) return JSON.parse(cached);
    
    const value = await factory();
    await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return value;
  }
  
  async invalidate(...keys: string[]) {
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
  
  async invalidatePattern(pattern: string) {
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
```

### 12.2 데이터베이스 최적화

| 전략 | 구현 | 대상 |
|------|------|------|
| Read Replica | RDS Read Replica → 읽기 전용 쿼리 라우팅 | 회의 목록, 검색, 관리자 통계 |
| Connection Pooling | PgBouncer 또는 Prisma Data Proxy | 전체 (max 50 connections/서비스) |
| 인덱스 | 6.3 인덱스 전략 참조 | 고빈도 쿼리 |
| Materialized View | 월간 사용량 집계 뷰 (1시간 갱신) | 관리자 사용량 대시보드 |
| 파티셔닝 | audit_logs: 월별 파티셔닝 | 감사로그 (대량 누적) |
| Soft Delete Index | `WHERE status != 'DELETED'` 부분 인덱스 | 소프트 삭제 테이블 |

```sql
-- 소프트 삭제 부분 인덱스 예시
CREATE INDEX idx_meetings_active 
  ON meetings (workspace_id, created_at DESC) 
  WHERE status != 'ARCHIVED';

-- 감사로그 월별 파티셔닝
CREATE TABLE audit_logs (
  id UUID DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ...
) PARTITION BY RANGE (created_at);

CREATE TABLE audit_logs_2025_01 PARTITION OF audit_logs
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

-- 월간 사용량 Materialized View
CREATE MATERIALIZED VIEW mv_monthly_usage AS
SELECT 
  workspace_id,
  date_trunc('month', created_at) AS month,
  type,
  SUM(consumed_units) AS total_units,
  SUM(cost_estimate) AS total_cost,
  COUNT(*) AS count
FROM usage_logs
GROUP BY workspace_id, date_trunc('month', created_at), type;

-- 1시간마다 갱신
-- (pg_cron 또는 애플리케이션 스케줄러)
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_monthly_usage;
```

### 12.3 대용량 파일 처리 최적화

| 단계 | 최적화 | 효과 |
|------|--------|------|
| 업로드 | S3 Presigned URL 직접 업로드 (멀티파트) | 서버 메모리 사용 제로 |
| 다운로드 (STT Worker) | S3 스트리밍 다운로드 (파이프라인) | 전체 파일 메모리 로드 방지 |
| 청크 분할 | FFmpeg 파이프라인 (stdin → stdout) | 디스크 I/O 최소화 |
| STT 병렬 | 3개 청크 동시 처리 | 처리 시간 ~1/3 |
| 오디오 재생 | CloudFront Signed URL + Range 요청 | 스트리밍 재생, 구간 탐색 |
| 내보내기 | S3 임시 저장 + Presigned URL | 서버 메모리 사용 최소 |

### 12.4 프론트엔드 성능

| 전략 | 구현 | 대상 |
|------|------|------|
| Code Splitting | Next.js dynamic import | 녹음 UI, 에디터, 차트 |
| Bundle 분석 | @next/bundle-analyzer | 빌드 시 |
| 이미지 최적화 | next/image (WebP, 사이즈별) | 아바타, 랜딩 |
| 폰트 최적화 | next/font (self-hosted, swap) | — |
| 프리페치 | Next.js Link prefetch | 대시보드 → 회의 상세 |
| 가상 스크롤 | @tanstack/react-virtual | 긴 트랜스크립트 세그먼트 목록 |
| 디바운스 | lodash.debounce | 검색, 편집 자동 저장 |
| 옵티미스틱 업데이트 | TanStack Query mutation | 세그먼트 편집, 회의록 편집 |
| 서비스 워커 | Workbox (next-pwa) | 정적 자산 오프라인 캐시 |

---

## 13. 환경 변수 관리

### 13.1 변수 목록

```env
# ─── Application ───
NODE_ENV=production
PORT=3000
API_BASE_URL=https://api.meetingai.com
WEB_BASE_URL=https://app.meetingai.com
WS_BASE_URL=wss://api.meetingai.com

# ─── Database ───
DATABASE_URL=postgresql://user:pass@host:5432/meeting_ai?schema=public
DATABASE_READ_URL=postgresql://user:pass@read-host:5432/meeting_ai?schema=public

# ─── Redis ───
REDIS_URL=redis://host:6379

# ─── AWS ───
AWS_REGION=ap-northeast-2
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
S3_RECORDINGS_BUCKET=meeting-ai-recordings
S3_EXPORTS_BUCKET=meeting-ai-exports
CLOUDFRONT_DOMAIN=cdn.meetingai.com
CLOUDFRONT_KEY_PAIR_ID=xxx
CLOUDFRONT_PRIVATE_KEY=xxx

# ─── Auth ───
JWT_SECRET=xxx
JWT_ACCESS_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d
GOOGLE_OAUTH_CLIENT_ID=xxx
GOOGLE_OAUTH_CLIENT_SECRET=xxx
GOOGLE_OAUTH_CALLBACK_URL=https://api.meetingai.com/v1/auth/oauth/google/callback

# ─── External APIs ───
OPENAI_API_KEY=xxx
OPENAI_ORG_ID=xxx

# ─── Stripe ───
STRIPE_SECRET_KEY=xxx
STRIPE_WEBHOOK_SECRET=xxx
STRIPE_PRO_PRICE_ID=price_xxx

# ─── Email ───
SENDGRID_API_KEY=xxx
SENDGRID_FROM_EMAIL=noreply@meetingai.com

# ─── Diarization ───
DIARIZATION_SERVICE_URL=http://diarize-worker:8000
HF_TOKEN=xxx  # Hugging Face (pyannote 모델 접근)

# ─── Monitoring ───
SENTRY_DSN=xxx
```

### 13.2 시크릿 관리

| 환경 | 방식 | 도구 |
|------|------|------|
| Local | `.env` 파일 (gitignore) | dotenv |
| Staging/Production | AWS Systems Manager Parameter Store (SecureString) | ECS Task Definition에서 참조 |
| CI/CD | GitHub Secrets | Actions workflow에서 참조 |

---

## 14. 로컬 개발 환경

### 14.1 Docker Compose

```yaml
# docker-compose.yml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: meeting_ai
      POSTGRES_USER: dev
      POSTGRES_PASSWORD: devpass
    ports:
      - '5432:5432'
    volumes:
      - pg_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - '6379:6379'

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports:
      - '9000:9000'
      - '9001:9001'
    volumes:
      - minio_data:/data

  # 로컬 Diarization 서버 (GPU 없으면 CPU 모드)
  diarize-local:
    build:
      context: ./docker/diarize-worker
      dockerfile: Dockerfile.local  # CPU 전용
    ports:
      - '8000:8000'
    environment:
      - DEVICE=cpu
      - HF_TOKEN=${HF_TOKEN}

volumes:
  pg_data:
  minio_data:
```

### 14.2 개발 스크립트

```json
// package.json (scripts)
{
  "scripts": {
    "dev": "next dev",
    "dev:api": "nest start --watch",
    "dev:ws": "nest start --watch --config nest-cli-ws.json",
    "dev:workers": "concurrently \"npm:worker:stt\" \"npm:worker:llm\"",
    "worker:stt": "ts-node src/workers/stt.worker.ts",
    "worker:llm": "ts-node src/workers/llm.worker.ts",
    "db:migrate": "prisma migrate dev",
    "db:seed": "prisma db seed",
    "db:studio": "prisma studio",
    "test:unit": "jest --config jest.unit.config.ts",
    "test:integration": "jest --config jest.integration.config.ts",
    "test:e2e": "playwright test",
    "lint": "eslint . --ext .ts,.tsx",
    "type-check": "tsc --noEmit",
    "docker:up": "docker compose up -d",
    "docker:down": "docker compose down"
  }
}
```

---

## 15. 기술 리스크 & 대응

| ID | 리스크 | 확률 | 영향 | 대응 전략 |
|----|--------|------|------|-----------|
| TR-001 | OpenAI API 장시간 장애 | M | H | 큐 대기 + 사용자 알림. Phase 2에서 폴백 모델(Deepgram/Claude) 자동 전환 |
| TR-002 | 실시간 STT 지연 > 5초 | H | M | 버퍼 크기 조정, WebSocket 서버 스케일아웃, 로컬 모델 폴백 |
| TR-003 | GPU 인스턴스 부족 (Diarization) | M | M | Spot Instance 활용 + On-Demand 폴백, 큐 우선순위 조정 |
| TR-004 | S3 비용 급증 (대용량 녹음) | M | M | 아카이브 파일 S3 Glacier 이관, 파일 크기 제한 강화 |
| TR-005 | 동시 녹음 폭주 → WS 서버 과부하 | L | H | 연결 수 기반 오토스케일링, 워크스페이스당 동시 녹음 제한 |
| TR-006 | LLM 응답 비정형 (JSON 파싱 실패) | M | M | JSON mode 강제, 파싱 실패 시 raw 저장 + 수동 편집 안내 |
| TR-007 | 긴 회의 (3h+) STT 처리 시간 | M | M | 청크 병렬도 증가 (3→5), 우선순위 큐 분리 |
| TR-008 | DB 커넥션 풀 소진 | L | H | PgBouncer 도입, 커넥션 모니터링 알람, 서비스별 풀 크기 제한 |
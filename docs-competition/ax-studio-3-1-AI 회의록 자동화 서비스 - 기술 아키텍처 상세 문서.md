# AI 회의록 자동화 서비스 — 기술 아키텍처 상세 문서

> 본 문서는 기존 기획 문서(doc-id: meeting-minutes-ai)의 기능·데이터 모델·상태머신·정책을 기반으로 기술 구현 관점에서 상세화한 것입니다.

---

## 0. 문서 전제

- **기반 문서**: meeting-minutes-ai (FULL SPEC)
- **아키텍처 스타일**: 모듈러 모놀리스 → Phase 2 이후 마이크로서비스 분리 가능 구조
- **[ASSUMPTION]** 클라우드: AWS (리전: ap-northeast-2, 서울)
- **[ASSUMPTION]** MVP 목표 동시 사용자: 500명, 일간 회의 생성: 200건
- **[ASSUMPTION]** 향후 스케일 대상: STT/Diarization 워커, WebSocket 서버

---

# PART 1: 시스템 아키텍처 & 서비스 컴포넌트

---

## 1. 시스템 아키텍처 개요

### 1.1 High-Level Architecture Diagram (텍스트)

```
┌─────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  Web App      │  │  Admin App   │  │  Stripe Webhook Client   │  │
│  │  (React/Next) │  │  (React/Next)│  │                          │  │
│  └──────┬───────┘  └──────┬───────┘  └────────────┬─────────────┘  │
│         │ HTTPS            │ HTTPS                  │ HTTPS          │
└─────────┼──────────────────┼────────────────────────┼────────────────┘
          │                  │                        │
┌─────────▼──────────────────▼────────────────────────▼────────────────┐
│                        EDGE / CDN LAYER                              │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │  CloudFront (Static Assets + Signed URL for Audio)              │ │
│  └─────────────────────────────┬───────────────────────────────────┘ │
└────────────────────────────────┼─────────────────────────────────────┘
                                 │
┌────────────────────────────────▼─────────────────────────────────────┐
│                        API GATEWAY LAYER                             │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │  ALB (Application Load Balancer)                                │ │
│  │  - HTTPS termination                                            │ │
│  │  - Path-based routing: /api/* → API Server, /ws/* → WS Server  │ │
│  └──────────┬──────────────────────────────┬───────────────────────┘ │
└─────────────┼──────────────────────────────┼─────────────────────────┘
              │                              │
┌─────────────▼──────────┐    ┌──────────────▼──────────────┐
│   API SERVER (REST)     │    │   WEBSOCKET SERVER           │
│   ┌──────────────────┐  │    │   ┌──────────────────────┐   │
│   │  NestJS App       │  │    │   │  NestJS Gateway       │   │
│   │  - Auth Module    │  │    │   │  - Recording Stream   │   │
│   │  - Workspace Mod  │  │    │   │  - Realtime STT       │   │
│   │  - Meeting Module │  │    │   │  - Connection Mgmt    │   │
│   │  - Transcript Mod │  │    │   └──────────────────────┘   │
│   │  - Minutes Module │  │    │                               │
│   │  - Admin Module   │  │    │   [Auto-scaling: 2~10 pods]  │
│   │  - Billing Module │  │    └──────────────────────────────┘
│   └──────────────────┘  │
│                          │
│   [Auto-scaling: 2~6]   │
└────────┬─────────────────┘
         │
┌────────▼─────────────────────────────────────────────────────────────┐
│                     BACKGROUND WORKER LAYER                          │
│  ┌────────────────┐ ┌────────────────┐ ┌──────────────────────────┐ │
│  │  STT Worker     │ │ Diarize Worker │ │  LLM Worker              │ │
│  │  (Whisper API)  │ │ (pyannote/GPU) │ │  (GPT-4o API)            │ │
│  │  [2~8 pods]     │ │ [1~4 pods/GPU] │ │  [2~6 pods]              │ │
│  └───────┬────────┘ └───────┬────────┘ └───────────┬────────────┘  │
│          │                  │                       │                │
│  ┌───────▼──────────────────▼───────────────────────▼──────────────┐ │
│  │                    MESSAGE QUEUE (BullMQ / Redis)                │ │
│  │  Queues: stt-queue, diarize-queue, llm-queue, email-queue       │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
         │
┌────────▼─────────────────────────────────────────────────────────────┐
│                        DATA LAYER                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐  ┌───────────┐ │
│  │  PostgreSQL   │  │  Redis        │  │  S3          │  │ OpenSearch│ │
│  │  (RDS)        │  │  (ElastiCache)│  │  (Audio/     │  │ (검색용)  │ │
│  │  - Primary    │  │  - Cache      │  │   Export     │  │ [Phase2] │ │
│  │  - Read Rep.  │  │  - Session    │  │   files)     │  │           │ │
│  │               │  │  - Queue      │  │              │  │           │ │
│  └──────────────┘  └──────────────┘  └────────────┘  └───────────┘ │
└──────────────────────────────────────────────────────────────────────┘
         │
┌────────▼─────────────────────────────────────────────────────────────┐
│                      EXTERNAL SERVICES                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────────────┐ │
│  │ OpenAI    │  │ Stripe    │  │ SendGrid  │  │ Google OAuth        │ │
│  │ Whisper   │  │ Payments  │  │ Email     │  │ Identity Provider   │ │
│  │ GPT-4o    │  │ Webhooks  │  │           │  │                     │ │
│  └──────────┘  └──────────┘  └──────────┘  └─────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### 1.2 아키텍처 결정 기록 (ADR 요약)

| ID | 결정 | 근거 | 트레이드오프 |
|----|------|------|-------------|
| ADR-001 | 모듈러 모놀리스 (NestJS 모듈 기반) | MVP 속도, 팀 규모 (3~5명), 도메인 경계 미확정 | 모듈 간 결합도 관리 필요. Phase 2에서 워커 분리 가능 |
| ADR-002 | PostgreSQL + Prisma ORM | 관계형 데이터 모델 적합, Prisma Migration 편의성 | NoSQL 대비 수평 확장 제한 → Read Replica + 캐시로 대응 |
| ADR-003 | BullMQ (Redis 기반) | NestJS 네이티브 통합, 재시도·딜레이·우선순위 지원 | Redis 단일 장애점 → ElastiCache Multi-AZ |
| ADR-004 | S3 Presigned URL 직접 업로드 | 대용량 파일(500MB)을 서버 경유 없이 처리, 서버 부하 최소화 | 클라이언트 구현 복잡도 증가, 업로드 완료 콜백 필요 |
| ADR-005 | WebSocket 별도 서버 분리 | 실시간 스트리밍 STT 부하 독립 스케일링 | 인증 상태 공유 (Redis 세션), 운영 복잡도 증가 |
| ADR-006 | GPU 워커 별도 노드 (Diarization) | pyannote-audio GPU 의존, CPU 노드와 리소스 격리 | GPU 인스턴스 비용, 콜드 스타트 지연 |

---

## 2. 기술 스택

### 2.1 프론트엔드

| 항목 | 기술 | 버전 | 비고 |
|------|------|------|------|
| 프레임워크 | Next.js (App Router) | 14.x | SSR + CSR 하이브리드, 정적 페이지(랜딩) ISR |
| 언어 | TypeScript | 5.x | 전체 strict mode |
| 상태관리 | Zustand | 4.x | 경량, 보일러플레이트 최소 |
| 서버 상태 | TanStack Query (React Query) | 5.x | API 캐싱, 폴링, 옵티미스틱 업데이트 |
| UI 컴포넌트 | shadcn/ui + Tailwind CSS | — | 커스터마이징 가능한 headless 컴포넌트 |
| 폼 관리 | React Hook Form + Zod | — | 유효성 검증 스키마 공유 (프론트·백엔드) |
| 리치 텍스트 | Tiptap | 2.x | 회의록 편집용 WYSIWYG |
| 오디오 처리 | Web Audio API + MediaRecorder | — | 브라우저 녹음, PCM 16kHz 변환 |
| WebSocket | native WebSocket + reconnecting-websocket | — | 실시간 STT 스트리밍 |
| 차트 | Recharts | 2.x | 대시보드·사용량 차트 |
| 오디오 플레이어 | wavesurfer.js | 7.x | 파형 시각화 + 구간 클릭 |

### 2.2 백엔드

| 항목 | 기술 | 버전 | 비고 |
|------|------|------|------|
| 프레임워크 | NestJS | 10.x | 모듈러 구조, DI 컨테이너, 데코레이터 기반 |
| 언어 | TypeScript | 5.x | strict mode |
| ORM | Prisma | 5.x | Type-safe query, Migration 관리 |
| DB | PostgreSQL | 16.x | RDS Multi-AZ (prod), 로컬 Docker (dev) |
| 캐시 / 세션 | Redis | 7.x | ElastiCache, 캐시 + 세션 + BullMQ 브로커 |
| 메시지 큐 | BullMQ | 5.x | Redis 기반, STT/Diarization/LLM/Email 큐 |
| 인증 | Passport.js + JWT | — | Local Strategy + Google OAuth2 Strategy |
| 파일 스토리지 | AWS S3 | — | 서버사이드 암호화 (AES-256-SSE) |
| 이메일 | SendGrid | — | 트랜잭셔널 이메일 (가입, 초대, 알림) |
| 결제 | Stripe SDK | — | Checkout Session, Webhooks, Customer Portal |
| API 문서 | Swagger (NestJS OpenAPI) | — | 자동 생성, /api/docs 경로 |

### 2.3 AI / ML 파이프라인

| 항목 | 기술 | 비고 |
|------|------|------|
| STT (배치) | OpenAI Whisper API (whisper-1) | 25MB 청크 제한, 병렬 3 요청 |
| STT (실시간) | [OPTION A] OpenAI Realtime API / [OPTION B] faster-whisper (자체 호스팅) | G001 미결 |
| 화자 분리 | pyannote/speaker-diarization-3.1 | GPU 필요 (NVIDIA T4 / A10G), Docker 컨테이너 |
| 회의록 생성 | OpenAI GPT-4o | temperature 0.3, structured output (JSON mode) |
| 오디오 전처리 | FFmpeg | 포맷 변환, 리샘플링, 청크 분할 |
| 오디오 VAD | Silero VAD | 무음 구간 감지 (청크 분할 최적화) |

### 2.4 인프라 / DevOps

| 항목 | 기술 | 비고 |
|------|------|------|
| 컨테이너 | Docker | 멀티 스테이지 빌드 |
| 오케스트레이션 | AWS ECS Fargate | 서버리스 컨테이너, 오토스케일링 |
| GPU 워커 | AWS ECS (EC2 launch type, g5.xlarge) | pyannote Diarization 전용 |
| CDN | CloudFront | 정적 자산 + 오디오 파일 Signed URL |
| DNS | Route 53 | — |
| 인증서 | ACM (AWS Certificate Manager) | TLS 1.2+ |
| IaC | Terraform | 인프라 코드 관리 |
| CI/CD | GitHub Actions | 빌드 → 테스트 → ECR 푸시 → ECS 배포 |
| 모니터링 | CloudWatch + Grafana | 메트릭, 로그, 알람 |
| APM | Sentry | 에러 추적, 성능 모니터링 |
| 로그 | CloudWatch Logs + Structured JSON | 구조화 로그, trace_id 전파 |

---

## 3. 인프라 구성 상세

### 3.1 AWS 리소스 맵

```
Region: ap-northeast-2 (Seoul)

VPC: meeting-ai-vpc (10.0.0.0/16)
├── Public Subnets (10.0.1.0/24, 10.0.2.0/24)
│   ├── ALB (internet-facing)
│   └── NAT Gateway
├── Private Subnets - App (10.0.10.0/24, 10.0.11.0/24)
│   ├── ECS Fargate: api-server (2~6 tasks)
│   ├── ECS Fargate: ws-server (2~10 tasks)
│   ├── ECS Fargate: stt-worker (2~8 tasks)
│   ├── ECS Fargate: llm-worker (2~6 tasks)
│   └── ECS EC2 (GPU): diarize-worker (1~4 instances)
├── Private Subnets - Data (10.0.20.0/24, 10.0.21.0/24)
│   ├── RDS PostgreSQL (Multi-AZ, db.r6g.large)
│   │   ├── Primary (write)
│   │   └── Read Replica (read-heavy queries)
│   └── ElastiCache Redis (cluster mode, cache.r6g.large)
│       ├── Cache / Session
│       └── BullMQ Broker
└── S3
    ├── meeting-ai-recordings (음성 파일, 서버사이드 암호화)
    ├── meeting-ai-exports (PDF/MD 임시 파일, 24h 라이프사이클)
    └── meeting-ai-assets (정적 자산, CloudFront 오리진)
```

### 3.2 오토스케일링 정책

| 서비스 | 메트릭 | Scale-out 조건 | Scale-in 조건 | Min | Max |
|--------|--------|----------------|---------------|-----|-----|
| api-server | CPU 사용률 | > 60% (3분) | < 30% (10분) | 2 | 6 |
| ws-server | 연결 수 / task | > 200 연결 | < 50 연결 | 2 | 10 |
| stt-worker | 큐 대기 건수 | > 10건 (5분) | 큐 0건 (10분) | 2 | 8 |
| diarize-worker | 큐 대기 건수 | > 5건 (5분) | 큐 0건 (15분) | 1 | 4 |
| llm-worker | 큐 대기 건수 | > 10건 (5분) | 큐 0건 (10분) | 2 | 6 |

### 3.3 환경 구성

| 환경 | 용도 | 인프라 규모 | DB | 외부 API |
|------|------|-------------|-----|----------|
| local | 개발 | Docker Compose (all-in-one) | PostgreSQL + Redis (Docker) | OpenAI (dev key), Stripe (test mode) |
| staging | 통합 테스트 / QA | ECS 최소 구성 (각 1 task) | RDS db.t3.medium + ElastiCache cache.t3.small | OpenAI (dev key), Stripe (test mode) |
| production | 운영 | 위 3.1 전체 구성 | RDS Multi-AZ db.r6g.large + ElastiCache cluster | OpenAI (prod key), Stripe (live mode) |

---

## 4. 서비스 컴포넌트 상세

### 4.1 API Server (NestJS)

#### 모듈 구조

```
src/
├── app.module.ts                    # 루트 모듈
├── common/                          # 공통 유틸
│   ├── guards/                      # AuthGuard, RolesGuard, WsMemberGuard
│   ├── interceptors/                # LoggingInterceptor, TransformInterceptor
│   ├── filters/                     # GlobalExceptionFilter
│   ├── decorators/                  # @CurrentUser, @Roles, @WorkspaceId
│   ├── pipes/                       # ZodValidationPipe
│   └── middleware/                  # RateLimitMiddleware, CorrelationIdMiddleware
├── auth/                            # F001, F002
│   ├── auth.module.ts
│   ├── auth.controller.ts           # POST /auth/signup, /auth/login, /auth/refresh
│   ├── auth.service.ts
│   ├── strategies/                   # LocalStrategy, GoogleStrategy, JwtStrategy
│   └── dto/                          # SignupDto, LoginDto (Zod schema)
├── workspace/                       # F003, F004, F005
│   ├── workspace.module.ts
│   ├── workspace.controller.ts      # CRUD /workspaces/:wsId
│   ├── workspace.service.ts
│   └── member/
│       ├── member.controller.ts     # /workspaces/:wsId/members/*
│       └── member.service.ts
├── meeting/                         # F006~F008, F017
│   ├── meeting.module.ts
│   ├── meeting.controller.ts        # CRUD /meetings/:meetingId
│   ├── meeting.service.ts
│   └── recording/
│       ├── recording.controller.ts  # /meetings/:meetingId/recording/*
│       └── recording.service.ts
├── transcript/                      # F009~F013
│   ├── transcript.module.ts
│   ├── transcript.controller.ts     # /meetings/:meetingId/transcript/*
│   ├── transcript.service.ts
│   └── segment/
│       ├── segment.controller.ts
│       └── segment.service.ts
├── minutes/                         # F014~F016, F018
│   ├── minutes.module.ts
│   ├── minutes.controller.ts        # /meetings/:meetingId/minutes/*
│   └── minutes.service.ts
├── billing/                         # F019, F020
│   ├── billing.module.ts
│   ├── billing.controller.ts        # /workspaces/:wsId/subscription/*
│   ├── billing.service.ts
│   └── stripe-webhook.controller.ts # POST /webhooks/stripe
├── admin/                           # F021~F024
│   ├── admin.module.ts
│   ├── admin-dashboard.controller.ts
│   ├── admin-workspace.controller.ts
│   ├── admin-user.controller.ts
│   ├── admin-usage.controller.ts
│   └── admin-settings.controller.ts
├── notification/                    # 이메일, 인앱 알림
│   ├── notification.module.ts
│   ├── email.service.ts             # SendGrid 연동
│   └── notification.service.ts
├── queue/                           # BullMQ 프로듀서
│   ├── queue.module.ts
│   └── producers/
│       ├── stt.producer.ts
│       ├── diarize.producer.ts
│       ├── llm.producer.ts
│       └── email.producer.ts
└── prisma/                          # Prisma 서비스
    ├── prisma.module.ts
    └── prisma.service.ts
```

#### 미들웨어 체인 (요청 처리 순서)

```
Request
  → CorrelationIdMiddleware (trace_id 생성/전파)
  → RateLimitMiddleware (IP + User 기준)
  → AuthGuard (JWT 검증)
  → RolesGuard (역할 확인: Admin/Owner/Member)
  → WsMemberGuard (워크스페이스 멤버십 확인)
  → ZodValidationPipe (요청 바디 유효성)
  → Controller → Service → Prisma
  → TransformInterceptor (응답 포맷 통일)
  → GlobalExceptionFilter (에러 포맷 통일)
Response
```

#### 인증 토큰 구조

```typescript
// JWT Access Token Payload
{
  sub: string;          // user_id (UUID)
  email: string;
  is_admin: boolean;
  iat: number;
  exp: number;          // +1h
}

// JWT Refresh Token Payload
{
  sub: string;          // user_id (UUID)
  type: "refresh";
  iat: number;
  exp: number;          // +7d or +30d (remember_me)
}
```

### 4.2 WebSocket Server

#### 연결 흐름

```
Client                          WS Server                    Redis         STT Engine
  │                                │                           │               │
  │── WS Connect (/ws/recording)──▶│                           │               │
  │   (JWT in query param)         │                           │               │
  │                                │── Verify JWT ────────────▶│               │
  │                                │◀─ User + WS info ────────│               │
  │                                │                           │               │
  │◀─ { type: "connected" } ──────│                           │               │
  │                                │                           │               │
  │── binary audio chunk (250ms) ─▶│                           │               │
  │── binary audio chunk ─────────▶│── buffer (5s) ───────────▶│               │
  │                                │                           │               │
  │                                │── audio buffer ───────────────────────────▶│
  │                                │◀─ { text, is_final:false } ───────────────│
  │◀─ { type:"transcript",        │                           │               │
  │     text, is_final:false } ────│                           │               │
  │                                │                           │               │
  │   ... (반복) ...               │                           │               │
  │                                │                           │               │
  │── { type: "stop" } ───────────▶│                           │               │
  │                                │── Save final audio ──────▶│ (S3 upload)   │
  │                                │── Enqueue STT job ───────▶│ (BullMQ)      │
  │◀─ { type: "stopped",          │                           │               │
  │     recording_id } ────────────│                           │               │
  │                                │                           │               │
  │── WS Close ───────────────────▶│                           │               │
```

#### 연결 관리

| 항목 | 설정 |
|------|------|
| 프로토콜 | WSS (TLS) |
| 인증 | 연결 시 query param에 JWT access_token, 30분마다 토큰 유효성 재확인 |
| Heartbeat | 30초 간격 ping/pong, 3회 연속 미응답 시 연결 종료 |
| 재연결 | 클라이언트: 자동 재연결 (1초 → 2초 → 5초, 최대 3회) |
| 버퍼링 | 서버: 5초 분량 오디오 버퍼 누적 후 STT 엔진 전달 |
| 동시 연결 제한 | 워크스페이스당 3개 (Redis에서 연결 수 추적) |
| 오디오 포맷 | PCM 16-bit, 16kHz, mono |
| 메시지 최대 크기 | 1MB (약 30초 분량) |

### 4.3 Background Worker Layer

#### 큐 구조 및 처리 흐름

```
┌──────────────────────────────────────────────────────────────┐
│                      PIPELINE ORCHESTRATOR                    │
│                                                              │
│  Meeting.status: processing                                  │
│       │                                                      │
│       ▼                                                      │
│  ┌─────────┐    완료     ┌─────────────┐    완료     ┌─────┐│
│  │stt-queue│───────────▶│diarize-queue│───────────▶│완료  ││
│  │         │            │             │            │상태  ││
│  │ Priority│            │ Priority    │            │변경  ││
│  │ 기본: 5 │            │ 기본: 5     │            │      ││
│  │ 실시간:1│            │             │            │      ││
│  └────┬────┘            └──────┬──────┘            └──────┘│
│       │ 실패                    │ 실패                       │
│       ▼                        ▼                            │
│  3회 재시도                3회 재시도                         │
│  (exponential              (exponential                     │
│   backoff)                  backoff)                        │
│       │ 최종실패                │ 최종실패                    │
│       ▼                        ▼                            │
│  Transcript.status         Meeting.status                   │
│  = failed                  = transcribed                    │
│  + 알림 발송               (화자 미분류 상태로 진행)          │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  ┌─────────┐    완료                                         │
│  │llm-queue│───────────▶ Minutes.status = generated          │
│  │         │            Meeting.status = summarized          │
│  │ Priority│            + 완료 알림 발송                      │
│  │ 기본: 5 │                                                 │
│  └────┬────┘                                                 │
│       │ 실패                                                  │
│       ▼                                                      │
│  3회 재시도 → 최종실패 시 Minutes.status = failed + 알림      │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  ┌───────────┐                                               │
│  │email-queue│ ──▶ SendGrid API 발송                         │
│  │ 기본: 10  │     실패 시 3회 재시도                          │
│  └───────────┘                                               │
└──────────────────────────────────────────────────────────────┘
```

#### 큐별 상세 설정

| 큐 | 동시성 | 재시도 | 재시도 딜레이 | 타임아웃 | Dead Letter |
|----|--------|--------|--------------|----------|-------------|
| stt-queue | 3/worker | 3회 | 10s → 30s → 90s (exponential) | 10분/청크 | stt-dlq |
| diarize-queue | 1/worker (GPU 점유) | 3회 | 30s → 60s → 180s | 30분 | diarize-dlq |
| llm-queue | 5/worker | 3회 | 5s → 15s → 45s | 5분 | llm-dlq |
| email-queue | 10/worker | 3회 | 5s → 10s → 30s | 30초 | email-dlq |

#### STT Worker 상세 처리

```typescript
// STT Worker pseudo-code
async processSTTJob(job: Job<STTJobData>) {
  const { meetingId, recordingId, language } = job.data;
  
  // 1. Recording 파일 URL 조회
  const recording = await getRecording(recordingId);
  
  // 2. Transcript 엔티티 생성 (status: processing)
  const transcript = await createTranscript(meetingId, { status: 'processing' });
  
  // 3. 오디오 청크 분할
  const chunks = await splitAudioChunks(recording.fileUrl, {
    maxSizeMB: 25,
    vadEnabled: true,  // 무음 구간 기반 분할
  });
  
  // 4. Whisper API 병렬 호출 (최대 3 동시)
  const results = await pMap(chunks, async (chunk) => {
    return await openai.audio.transcriptions.create({
      model: 'whisper-1',
      file: chunk.stream,
      language: language,
      response_format: 'verbose_json',  // word-level timestamps
      timestamp_granularities: ['word', 'segment'],
    });
  }, { concurrency: 3 });
  
  // 5. 결과 결합 (오프셋 보정)
  const segments = mergeTranscriptResults(results, chunks);
  
  // 6. TranscriptSegment 벌크 생성
  await bulkCreateSegments(transcript.id, segments);
  
  // 7. Transcript status → completed
  await updateTranscript(transcript.id, { status: 'completed' });
  
  // 8. Diarization 큐 발행
  await diarizeQueue.add('diarize', {
    meetingId,
    recordingId,
    transcriptId: transcript.id,
  });
  
  // 9. UsageLog 기록
  await createUsageLog({
    workspaceId: recording.meeting.workspaceId,
    meetingId,
    type: 'stt',
    consumedUnits: recording.durationSeconds,
  });
}
```

#### Diarization Worker 상세 처리

```typescript
// Diarization Worker pseudo-code
async processDiarizeJob(job: Job<DiarizeJobData>) {
  const { meetingId, recordingId, transcriptId } = job.data;
  
  // 1. 오디오 파일 다운로드 (또는 스트리밍)
  const audioPath = await downloadToTemp(recordingId);
  
  // 2. pyannote diarization 호출 (gRPC 또는 HTTP)
  const diarizeResult = await diarizationClient.process({
    audioPath,
    minSpeakers: 1,
    maxSpeakers: 20,
  });
  // Result: [{ speaker: "SPEAKER_00", start: 0.5, end: 3.2 }, ...]
  
  // 3. Speaker 엔티티 생성
  const speakerMap = {};
  const uniqueSpeakers = [...new Set(diarizeResult.map(s => s.speaker))];
  for (let i = 0; i < uniqueSpeakers.length; i++) {
    const speaker = await createSpeaker({
      meetingId,
      label: `화자 ${i + 1}`,
      displayName: null, // 수동 매핑 전
    });
    speakerMap[uniqueSpeakers[i]] = speaker.id;
  }
  
  // 4. TranscriptSegment에 speaker_id 매핑 (시간축 교차 매칭)
  const segments = await getSegments(transcriptId);
  for (const segment of segments) {
    const matchedSpeaker = findBestSpeakerMatch(
      diarizeResult, 
      segment.startTime, 
      segment.endTime
    );
    if (matchedSpeaker) {
      await updateSegment(segment.id, { 
        speakerId: speakerMap[matchedSpeaker] 
      });
    }
  }
  
  // 5. Meeting status → transcribed
  await updateMeeting(meetingId, { status: 'transcribed' });
  
  // 6. 완료 알림
  await notifyTranscriptComplete(meetingId);
  
  // 7. 임시 파일 정리
  await cleanupTemp(audioPath);
}
```

#### LLM Worker 상세 처리

```typescript
// LLM Worker pseudo-code
async processLLMJob(job: Job<LLMJobData>) {
  const { meetingId, transcriptId, promptTemplateId, instruction } = job.data;
  
  // 1. Transcript + Meeting 메타정보 조회
  const transcript = await getFullTranscript(transcriptId);
  const meeting = await getMeeting(meetingId);
  
  // 2. 프롬프트 템플릿 조회
  const templates = await getPromptTemplates(promptTemplateId);
  
  // 3. 토큰 수 추산
  const estimatedTokens = estimateTokenCount(transcript.fullText);
  
  let summaryInput: string;
  
  // 4. 컨텍스트 윈도우 초과 시 2단계 요약
  if (estimatedTokens > 100000) {  // GPT-4o 128k 윈도우의 ~80%
    // 4a. 구간별 요약 (10분 단위)
    const chunks = splitByTime(transcript.segments, 600); // 10min
    const chunkSummaries = await pMap(chunks, async (chunk) => {
      return await openai.chat.completions.create({
        model: 'gpt-4o',
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: templates.chunkSummaryPrompt },
          { role: 'user', content: formatChunkForLLM(chunk) },
        ],
      });
    }, { concurrency: 3 });
    
    summaryInput = combineChunkSummaries(chunkSummaries);
  } else {
    summaryInput = formatTranscriptForLLM(transcript, meeting);
  }
  
  // 5. 최종 회의록 생성
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    temperature: 0.3,
    max_tokens: 4096,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: templates.systemPrompt },
      { role: 'user', content: [
        summaryInput,
        instruction ? `\n\n추가 요청사항: ${instruction}` : '',
      ].join('') },
    ],
  });
  
  // 6. 응답 파싱
  const parsed = JSON.parse(response.choices[0].message.content);
  // Expected: { summary, action_items, decisions, key_topics }
  
  // 7. Minutes 엔티티 생성/업데이트
  await upsertMinutes(meetingId, {
    summary: parsed.summary,
    actionItems: parsed.action_items,
    decisions: parsed.decisions,
    keyTopics: parsed.key_topics,
    rawLlmResponse: response.choices[0].message.content,
    promptTemplateId,
    status: 'generated',
  });
  
  // 8. Meeting status → summarized
  await updateMeeting(meetingId, { status: 'summarized' });
  
  // 9. UsageLog 기록
  await createUsageLog({
    workspaceId: meeting.workspaceId,
    meetingId,
    type: 'llm',
    consumedUnits: response.usage.total_tokens,
    costEstimate: calculateCost(response.usage),
  });
  
  // 10. 완료 알림
  await notifyMinutesComplete(meetingId);
}
```

### 4.4 LLM 프롬프트 설계

#### 시스템 프롬프트 (회의록 생성)

```
당신은 전문 회의록 작성 비서입니다. 
제공된 회의 트랜스크립트를 분석하여 구조화된 회의록을 JSON 형식으로 작성하세요.

## 출력 형식 (JSON)
{
  "summary": "회의 전체 요약 (3~5문장)",
  "action_items": [
    {
      "content": "액션 내용",
      "assignee": "담당자 (트랜스크립트에서 추론, 불명확하면 null)",
      "due_date": "기한 (언급된 경우, 없으면 null)",
      "priority": "high | medium | low"
    }
  ],
  "decisions": [
    {
      "content": "결정 사항",
      "context": "결정 배경/근거 (1문장)"
    }
  ],
  "key_topics": ["주제1", "주제2", ...]
}

## 규칙
- 트랜스크립트에 명시된 내용만 기반으로 작성 (추측 금지)
- 화자 라벨을 활용하여 누가 말한 내용인지 구분
- 액션아이템은 구체적이고 실행 가능한 형태로 작성
- 결정사항은 회의에서 합의/확정된 내용만 포함
- 한국어로 작성
```

#### 구간 요약 프롬프트 (긴 회의용)

```
당신은 회의 트랜스크립트 분석가입니다.
아래 회의 구간의 핵심 내용을 요약하세요.

## 출력 형식 (JSON)
{
  "segment_summary": "이 구간의 핵심 내용 (2~3문장)",
  "action_items_mentioned": ["언급된 액션 아이템"],
  "decisions_mentioned": ["언급된 결정 사항"],
  "topics": ["논의된 주제"]
}

## 규칙
- 구간 내 내용만 기반으로 작성
- 중요 발언은 화자와 함께 기록
```

---

## 5. 프론트엔드 아키텍처 상세

### 5.1 프로젝트 구조

```
src/
├── app/                          # Next.js App Router
│   ├── (public)/                 # 공개 라우트 그룹
│   │   ├── page.tsx              # 랜딩 (/)
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── (authenticated)/          # 인증 필수 라우트 그룹
│   │   ├── layout.tsx            # 사이드바 + 헤더 레이아웃
│   │   ├── dashboard/page.tsx
│   │   ├── meetings/
│   │   │   ├── page.tsx          # 목록
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/
│   │   │       ├── page.tsx      # 상세
│   │   │       ├── recording/page.tsx
│   │   │       ├── transcript/page.tsx
│   │   │       └── minutes/page.tsx
│   │   └── settings/
│   │       ├── profile/page.tsx
│   │       ├── workspace/page.tsx
│   │       └── billing/page.tsx
│   ├── (admin)/                  # 관리자 라우트 그룹
│   │   ├── layout.tsx            # 관리자 레이아웃
│   │   └── admin/
│   │       ├── page.tsx          # 대시보드
│   │       ├── workspaces/page.tsx
│   │       ├── users/page.tsx
│   │       ├── usage/page.tsx
│   │       └── settings/page.tsx
│   └── api/                      # API Routes (Stripe webhook 등)
│       └── webhooks/stripe/route.ts
├── components/
│   ├── ui/                       # shadcn/ui 기반 공통 컴포넌트
│   ├── layout/                   # Header, Sidebar, Footer
│   ├── meeting/                  # 회의 관련 컴포넌트
│   │   ├── RecordingPanel.tsx
│   │   ├── TranscriptEditor.tsx
│   │   ├── SegmentItem.tsx
│   │   ├── SpeakerLegend.tsx
│   │   ├── MinutesEditor.tsx
│   │   ├── ActionItemList.tsx
│   │   ├── AudioPlayer.tsx
│   │   └── ProcessingPipeline.tsx
│   └── admin/                    # 관리자 컴포넌트
├── hooks/
│   ├── useAuth.ts                # 인증 상태 관리
│   ├── useWorkspace.ts           # 현재 워크스페이스
│   ├── useRecording.ts           # MediaRecorder + WebSocket
│   ├── useRealtimeTranscript.ts  # 실시간 STT 수신
│   ├── useAudioPlayer.ts         # 오디오 재생 + 구간 동기화
│   └── usePolling.ts             # 상태 폴링 (처리 중)
├── lib/
│   ├── api/                      # API 클라이언트 (axios/fetch wrapper)
│   │   ├── client.ts             # base client (토큰 인터셉터)
│   │   ├── auth.ts
│   │   ├── meetings.ts
│   │   ├── transcripts.ts
│   │   ├── minutes.ts
│   │   └── admin.ts
│   ├── ws/                       # WebSocket 클라이언트
│   │   └── recordingSocket.ts
│   ├── audio/                    # 오디오 유틸리티
│   │   ├── recorder.ts           # MediaRecorder wrapper
│   │   └── pcmConverter.ts       # PCM 16kHz 변환
│   └── utils/                    # 공통 유틸
│       ├── formatters.ts
│       └── validators.ts
├── stores/
│   ├── authStore.ts              # Zustand: 인증 상태
│   ├── workspaceStore.ts         # Zustand: 워크스페이스
│   └── recordingStore.ts         # Zustand: 녹음 상태
└── types/
    ├── api.ts                    # API 응답 타입
    ├── meeting.ts
    ├── transcript.ts
    └── minutes.ts
```

### 5.2 핵심 클라이언트 훅: useRecording

```typescript
// hooks/useRecording.ts (간소화)
export function useRecording(meetingId: string) {
  const [status, setStatus] = useState<'idle'|'recording'|'paused'|'stopping'>('idle');
  const [duration, setDuration] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const start = async () => {
    // 1. 마이크 권한 요청
    const stream = await navigator.mediaDevices.getUserMedia({ 
      audio: { sampleRate: 16000, channelCount: 1 } 
    });
    
    // 2. WebSocket 연결
    const token = authStore.getState().accessToken;
    wsRef.current = new WebSocket(
      `${WS_URL}/ws/recording/${meetingId}?token=${token}`
    );
    
    // 3. MediaRecorder 시작
    const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
    recorderRef.current = recorder;
    
    recorder.ondataavailable = (e) => {
      chunksRef.current.push(e.data);
      // PCM 변환 후 WS 전송
      convertToPCM(e.data).then(pcm => {
        wsRef.current?.send(pcm);
      });
    };
    
    recorder.start(250); // 250ms 간격
    setStatus('recording');
    
    // 4. 실시간 STT 수신
    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'transcript') {
        // Zustand store 또는 콜백으로 전달
        onTranscriptChunk(data);
      }
    };
  };

  const stop = async () => {
    setStatus('stopping');
    recorderRef.current?.stop();
    wsRef.current?.send(JSON.stringify({ type: 'stop' }));
    
    // 최종 오디오 Blob 조합 → S3 업로드
    const finalBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
    await uploadRecording(meetingId, finalBlob);
    
    wsRef.current?.close();
    setStatus('idle');
  };

  return { status, duration, start, stop, pause, resume };
}
```

### 5.3 상태 폴링 전략

| 대상 | 폴링 간격 | 종료 조건 | 구현 |
|------|-----------|-----------|------|
| STT 처리 상태 | 5초 | status = completed \| failed | TanStack Query refetchInterval |
| Diarization 상태 | 5초 | STT 완료 후 시작, status = transcribed | TanStack Query refetchInterval |
| LLM 회의록 생성 | 3초 | status = generated \| failed | TanStack Query refetchInterval |
| 파일 업로드 진행 | — | 완료/실패 | S3 presigned URL + XMLHttpRequest progress event |

```typescript
// 폴링 예시: 처리 상태 모니터링
const { data: status } = useQuery({
  queryKey: ['meeting-status', meetingId],
  queryFn: () => api.meetings.getStatus(meetingId),
  refetchInterval: (data) => {
    if (!data) return 5000;
    if (['transcribed', 'summarized', 'confirmed'].includes(data.status)) {
      return false; // 폴링 중지
    }
    if (data.status === 'failed') return false;
    return data.status === 'processing' ? 5000 : 3000;
  },
});
```
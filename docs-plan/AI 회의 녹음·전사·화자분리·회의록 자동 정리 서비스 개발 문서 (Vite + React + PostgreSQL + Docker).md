# AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스 개발 문서 (Vite + React + PostgreSQL + Docker)

## 1. 문서 목적

본 문서는 기존 기획 문서를 상용서비스 기준으로 재검토하고, Vite + React + PostgreSQL + Docker 기반으로 실제 개발 가능한 수준의 기술 문서 초안을 정의한다.

문서 범위는 다음을 포함한다.

- 기존 기획 문서 보정 제안
- 상용서비스 기준 시스템 아키텍처
- 프론트엔드/백엔드/워커/DB 구조
- Docker 기반 개발·운영 환경
- PostgreSQL 데이터 설계 기준
- API 설계 원칙
- 보안/권한/감사/삭제 정책
- 운영 및 장애 대응 기준
- NFR 및 배포 고려사항

---

## 2. 기존 기획 문서 검토 및 보정 제안

기존 기획은 MVP 관점에서는 충분히 구조화되어 있으나, 상용서비스 버전으로 전환하려면 아래 항목을 보정해야 한다.

### 2.1 용어 및 모델명 정정

| 항목 | 기존 내용 | 보정 제안 | 사유 |
|------|-----------|-----------|------|
| 음성 모델 표기 | OpenAI Shisper | OpenAI Whisper 계열 또는 OpenAI Speech-to-Text [TBD] | 모델명 오기 가능성이 높음 |
| 실시간 화자분리 | STT와 함께 자동 처리 | STT와 diarization을 분리된 처리 단계로 정의 | 상용 구현에서는 전사와 화자분리가 동일 엔진이 아닐 수 있음 |
| 회의록 생성 | 단일 LLM 호출 | 요약/결정사항/액션아이템을 분리 프롬프트 또는 후처리 파이프라인으로 정의 | 품질 및 재처리 단위 분리 필요 |

### 2.2 상용서비스 기준으로 추가 보완이 필요한 부분

| 영역 | 현재 상태 | 보완 필요 내용 |
|------|-----------|----------------|
| 인증 | 이메일 로그인 중심 | SSO 확장 가능성, 세션 정책, 관리자 MFA [TBD] |
| 권한 | User/Admin 중심 | 공유 링크 접근자, 읽기 전용 참여자, 내부 운영 권한 분리 필요 |
| 데이터 보존 | [법무검토], [TBD] 중심 | 실제 보존/파기 배치 설계 필요 |
| 오디오 저장 | 개념 수준 | 객체스토리지 분리, 업로드 서명 URL, 암호화 정책 필요 |
| 비동기 처리 | 작업 관리 존재 | 큐 구조, 재시도 정책, DLQ 유사 처리 기준 필요 |
| 검색 | 키워드 검색 | PostgreSQL FTS 또는 외부 검색엔진 사용 기준 필요 |
| 관측성 | 로그 중심 | 메트릭, 트레이싱, 알람 기준 추가 필요 |
| 배포 | 미정 | Docker 이미지 전략, 환경 분리, 롤백 전략 필요 |
| 비용 통제 | 없음 | STT/LLM 호출량 추적 및 제한 필요 |
| Abuse 대응 | 일부 존재 | 업로드 폭주, 공유 링크 남용, 무한 재생성 요청 방지 필요 |

### 2.3 기획 문서 구조상 수정 권장 사항

1. **회의 상태와 작업 상태를 더 명확히 분리해야 한다.**
   - Meeting 상태는 사용자 관점 상태
   - ProcessingJob 상태는 시스템 처리 상태
   - UI에서 두 상태를 혼합 노출하면 운영 판단이 어려워진다.

2. **화자 엔티티 정책을 강화해야 한다.**
   - 자동 감지 화자와 사용자 명명 화자를 분리해야 한다.
   - 화자 병합/분리 이력 저장이 필요하다.

3. **공유 링크 정책을 강화해야 한다.**
   - 링크 토큰은 단순 active/revoked 외에 접근 로그가 필요하다.
   - 비밀번호 보호 여부는 [TBD]지만 상용서비스에서는 검토 가치가 높다.

4. **요약문 재생성 기준이 필요하다.**
   - 전사 수정 후 자동 재생성할지
   - 사용자가 수동으로 재생성할지
   - 동일 버전에서 중복 생성 요청을 막을지
   이 기준이 없으면 비용과 UX가 불안정해진다.

5. **삭제 정책은 soft delete와 physical delete를 분리해야 한다.**
   - UI 비노출
   - 검색 인덱스 제거
   - 객체스토리지 삭제
   - 백업 보존 정책
   를 각각 분리해야 한다.

---

## 3. 상용서비스 목표 아키텍처

### 3.1 아키텍처 개요

본 서비스는 다음 6개 레이어로 구성한다.

1. **Web Client**
   - Vite + React 기반 SPA
   - 실시간 녹음, 전사 스트림 표시, 회의록 편집 UI 담당

2. **API Server**
   - 인증, 회의 관리, 전사 조회, 요약 조회, 공유, 관리자 기능 제공
   - PostgreSQL과 직접 통신
   - 객체스토리지 업로드 URL 발급

3. **Worker**
   - 전사 후처리
   - 화자 분리
   - 요약 생성
   - 알림 발송
   - 삭제 배치 처리

4. **PostgreSQL**
   - 서비스의 주 데이터 저장소
   - 사용자, 회의, 전사, 요약, 작업, 감사로그 저장

5. **Object Storage**
   - 원본 음성 파일 및 파생 파일 저장
   - PostgreSQL에는 메타데이터만 저장

6. **External AI Providers**
   - STT API
   - LLM 요약 API
   - 필요 시 diarization 전용 엔진 [TBD]

### 3.2 권장 시스템 구성도

```text
[React Web (Vite)]
        |
        v
 [API Gateway / Reverse Proxy]
        |
        v
     [API Server] -------------------- [PostgreSQL]
        |   \                              |
        |    \                             |
        |     \-----> [Redis/Queue] -------|
        |                   |
        |                   v
        |                [Worker]
        |                   |
        |      -----------------------------
        |      |             |             |
        v      v             v             v
[Object Storage]     [STT Provider] [LLM Provider] [Notification Provider]
```

### 3.3 상용서비스 버전 핵심 원칙

- 프론트엔드와 백엔드를 분리 배포한다.
- 음성 파일은 DB에 저장하지 않고 객체스토리지에 저장한다.
- 전사/요약은 동기 API가 아니라 비동기 작업 기반으로 처리한다.
- 모든 관리자 행위는 감사로그를 남긴다.
- 공유 및 열람은 리소스 단위 권한 검사를 강제한다.
- 오디오 업로드 및 스트리밍 API에는 idempotency와 rate limit을 적용한다.
- 장애 발생 시 재처리 가능한 작업 단위를 유지한다.

---

## 4. 기술 스택 제안

## 4.1 필수 스택

| 레이어 | 기술 | 선택 이유 |
|--------|------|-----------|
| Frontend | Vite + React + TypeScript | 빠른 개발, 빌드 속도, 타입 안정성 |
| UI | React Query, React Router, Zustand 또는 Redux Toolkit | 서버 상태/라우팅/클라이언트 상태 분리 |
| Backend | Node.js + TypeScript + NestJS 또는 Fastify/Express [OPTION A/B] | React와 타입 공유 용이, 생산성 높음 |
| DB | PostgreSQL | 관계형 데이터, JSONB, FTS, 안정성 |
| Cache/Queue | Redis | 작업 큐, rate limit, 캐시 |
| Worker | Node.js Worker | 백엔드와 코드 공유 가능 |
| Storage | S3 호환 객체스토리지 [TBD] | 대용량 오디오 저장 적합 |
| Infra | Docker, Docker Compose, 향후 Kubernetes [OPTION A/B] | 개발/운영 일관성 |
| Auth | JWT + Refresh Token 또는 Session [OPTION A/B] | SPA와 API 분리 구조 대응 |
| Observability | OpenTelemetry, Prometheus/Grafana, Sentry [OPTION A/B] | 상용서비스 운영성 강화 |

## 4.2 프론트엔드 라이브러리 권장

| 영역 | 권장안 |
|------|--------|
| 폼 | React Hook Form + Zod |
| API 통신 | Axios 또는 fetch wrapper |
| 서버 상태 | TanStack Query |
| 테이블 | TanStack Table |
| 오디오 처리 | MediaRecorder API + Web Audio API |
| 에디터 | 경량 커스텀 편집 UI 또는 Slate/Lexical [TBD] |
| 스타일 | Tailwind CSS + 컴포넌트 시스템 |
| 테스트 | Vitest, React Testing Library, Playwright |

## 4.3 백엔드 프레임워크 선택 제안

| 옵션 | 설명 | 추천도 |
|------|------|--------|
| [OPTION A] NestJS | 모듈 구조, DI, 대형 서비스 운영 적합 | 높음 |
| [OPTION B] Fastify + TypeScript | 가볍고 빠름, 직접 구조 설계 필요 | 중간 |

[ASSUMPTION] 상용서비스 기준으로는 **NestJS + TypeScript**를 우선 추천한다.

---

## 5. 리포지토리 구조 제안

### 5.1 모노레포 권장 구조

```text
repo/
├─ apps/
│  ├─ web/                  # Vite + React
│  ├─ api/                  # NestJS API
│  └─ worker/               # 비동기 작업 처리
├─ packages/
│  ├─ shared-types/         # 공통 타입
│  ├─ ui/                   # 공통 UI 컴포넌트
│  ├─ config/               # eslint, tsconfig, env schema
│  └─ utils/                # 공통 유틸
├─ infra/
│  ├─ docker/
│  ├─ nginx/
│  ├─ scripts/
│  └─ compose/
├─ docs/
└─ migrations/
```

### 5.2 서비스 디렉토리 예시

#### web

```text
src/
├─ app/
├─ pages/
├─ features/
│  ├─ auth/
│  ├─ meetings/
│  ├─ live-transcript/
│  ├─ transcript-editor/
│  ├─ summaries/
│  └─ admin/
├─ components/
├─ hooks/
├─ services/
├─ stores/
└─ types/
```

#### api

```text
src/
├─ main.ts
├─ modules/
│  ├─ auth/
│  ├─ users/
│  ├─ meetings/
│  ├─ audio/
│  ├─ transcripts/
│  ├─ speakers/
│  ├─ summaries/
│  ├─ shares/
│  ├─ search/
│  ├─ admin/
│  ├─ audit/
│  └─ notifications/
├─ common/
│  ├─ guards/
│  ├─ interceptors/
│  ├─ filters/
│  ├─ decorators/
│  └─ errors/
└─ infra/
   ├─ db/
   ├─ queue/
   ├─ storage/
   └─ providers/
```

#### worker

```text
src/
├─ jobs/
│  ├─ transcript.job.ts
│  ├─ diarization.job.ts
│  ├─ summary.job.ts
│  ├─ notification.job.ts
│  └─ deletion.job.ts
├─ processors/
├─ providers/
└─ shared/
```

---

## 6. Docker 기반 환경 설계

## 6.1 컨테이너 구성

| 서비스명 | 역할 | 비고 |
|----------|------|------|
| web | React 정적 파일 빌드/서빙 | Nginx 또는 CDN 연계 |
| api | 백엔드 API 서버 | 내부망 DB 연결 |
| worker | 비동기 작업 처리 | 큐 소비 |
| postgres | 메인 DB | 운영은 매니지드 권장 [ASSUMPTION] |
| redis | 큐/캐시/rate limit | 운영 필수 |
| nginx | 리버스 프록시 | TLS 종료 지점 [운영 환경] |
| migrator | 마이그레이션 전용 잡 | 배포 시 1회 실행 |

## 6.2 개발용 Docker Compose 예시 구조

```text
docker-compose.yml
docker-compose.dev.yml
.env
.env.api
.env.web
.env.worker
```

### 6.3 개발 환경 compose 예시

```yaml
version: "3.9"
services:
  web:
    build:
      context: .
      dockerfile: ./infra/docker/web.Dockerfile
    ports:
      - "5173:5173"
    env_file:
      - .env.web
    depends_on:
      - api

  api:
    build:
      context: .
      dockerfile: ./infra/docker/api.Dockerfile
    ports:
      - "3000:3000"
    env_file:
      - .env.api
    depends_on:
      - postgres
      - redis

  worker:
    build:
      context: .
      dockerfile: ./infra/docker/worker.Dockerfile
    env_file:
      - .env.worker
    depends_on:
      - postgres
      - redis

  postgres:
    image: postgres:16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: meeting_ai
      POSTGRES_USER: meeting_ai
      POSTGRES_PASSWORD: meeting_ai_local
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7
    ports:
      - "6379:6379"

volumes:
  postgres_data:
```

### 6.4 Dockerfile 전략

| 대상 | 전략 |
|------|------|
| web | multi-stage build, node build 후 nginx serve |
| api | deps → build → runtime slim |
| worker | api와 유사하되 worker entrypoint 분리 |
| 보안 | non-root user 실행 권장 |
| 이미지 관리 | 버전 태그 + git sha 태그 병행 |

---

## 7. 프론트엔드 개발 문서

## 7.1 프론트엔드 아키텍처 원칙

- 화면 상태와 서버 상태를 분리한다.
- 전사 스트리밍 UI는 별도 feature 모듈로 분리한다.
- 인증 정보는 메모리 + secure storage 전략을 사용한다. 구체 구현은 [백엔드정의].
- 관리자 영역은 일반 사용자 영역과 라우팅 및 권한 가드를 분리한다.
- 대용량 전사문은 가상 스크롤을 사용한다.
- 오디오 스트림 전송은 재시도와 중복 방지 키를 포함한다.

## 7.2 페이지-기능 매핑 구현 기준

| 페이지 | 프론트엔드 모듈 | 주요 상태 |
|--------|----------------|-----------|
| /login | auth | submitting, success, error |
| /meetings | meetings-list | loading, empty, loaded, error |
| /meetings/:id/live | live-transcript | idle, recording, reconnecting, processing |
| /meetings/:id | meeting-detail | loading, processing, completed, failed |
| /meetings/:id/transcript | transcript-editor | pristine, dirty, saving, conflict |
| /admin/jobs | admin-jobs | filtering, retrying, failed |

## 7.3 실시간 녹음 프론트 처리 흐름

1. 브라우저 마이크 권한 요청
2. MediaRecorder 또는 Web Audio API로 청크 생성
3. 청크 시퀀스 번호 부여
4. `idempotency_key` 생성
5. API 또는 스트리밍 업로드 채널로 전송
6. 부분 전사 결과 수신 후 UI 반영
7. 네트워크 오류 시 재시도 또는 로컬 버퍼 유지
8. 종료 시 세션 finalize 호출

## 7.4 프론트엔드 상태 관리 권장안

| 상태 종류 | 저장 위치 |
|----------|-----------|
| 인증 사용자 | auth store |
| 회의 목록 필터 | URL query + local state |
| 서버 데이터 | React Query |
| 실시간 스트림 임시 세그먼트 | feature local store |
| 전사 편집 중 draft | editor local state |
| UI 토스트/모달 | global ui store |

## 7.5 프론트엔드 환경변수 예시

| 변수명 | 설명 |
|--------|------|
| VITE_API_BASE_URL | API 서버 주소 |
| VITE_APP_ENV | 실행 환경 |
| VITE_SENTRY_DSN | 프론트 오류 추적 [TBD] |
| VITE_FEATURE_REALTIME | 실시간 기능 토글 |

---

## 8. 백엔드 개발 문서

## 8.1 백엔드 아키텍처 원칙

- API 서버는 요청-응답 책임만 가진다.
- 무거운 AI 처리와 파일 후처리는 워커에서 수행한다.
- DB 트랜잭션은 짧게 유지한다.
- 외부 API 실패는 도메인 상태와 작업 상태에 반영한다.
- 모든 쓰기 작업은 감사 가능해야 한다.
- API 버전은 `/api/v1` 형태로 시작한다.

## 8.2 모듈 구조

| 모듈 | 책임 |
|------|------|
| auth | 회원가입, 로그인, 토큰 갱신 |
| users | 프로필, 설정, 삭제 요청 |
| meetings | 회의 CRUD, 목록, 상세 |
| audio | 업로드 URL 발급, 업로드 완료 처리 |
| transcripts | 전사 조회/수정/버전 관리 |
| speakers | 화자명 수정, 병합 [TBD] |
| summaries | 요약 생성, 조회, 재생성 |
| shares | 공유 권한 및 링크 관리 |
| search | 회의/전사/요약 검색 |
| admin | 운영 기능 |
| audit | 감사로그 기록 및 조회 |
| notifications | 알림 발송 연계 |

## 8.3 비동기 처리 권장 구조

| Job Type | 설명 | 큐 분리 권장 |
|----------|------|--------------|
| audio_preprocess | 업로드 파일 검증/변환 | Y |
| transcript_generate | STT 수행 | Y |
| speaker_diarization | 화자 분리 | Y |
| summary_generate | LLM 요약 생성 | Y |
| notification_send | 알림 발송 | Y |
| data_delete | 삭제 배치 | Y |

## 8.4 API 설계 원칙

- REST 우선
- 실시간 전사는 HTTP chunk 업로드 또는 WebSocket/SSE [OPTION A/B]
- 상용 1차는 구현 복잡도를 고려해 **HTTP 청크 업로드 + polling/SSE 혼합** 권장 [ASSUMPTION]
- 쓰기 요청은 idempotency 지원
- 리스트 조회는 페이지네이션 필수
- 관리자 API와 사용자 API는 경로 분리
- 외부 공개 공유 링크 API는 별도 guard 적용

## 8.5 API 계약 원칙

| 항목 | 원칙 |
|------|------|
| 시간 필드 | ISO 8601 문자열 |
| ID 필드 | UUID 또는 ULID [TBD] |
| 상태 필드 | enum 문자열 |
| 페이지네이션 | page, size, total_count 또는 cursor [OPTION A/B] |
| 에러 응답 | code, message, request_id, details(optional) |
| 버전 호환성 | 필드 삭제보다 deprecate 우선 |

### 8.6 공통 에러 응답 예시

```json
{
  "code": "AUTHZ_001",
  "message": "접근 권한이 없습니다",
  "request_id": "req_xxx",
  "details": null
}
```

---

## 9. PostgreSQL 데이터 설계 문서

## 9.1 설계 원칙

- 오디오 바이너리는 저장하지 않는다.
- 텍스트 검색은 PostgreSQL FTS를 우선 검토한다.
- JSONB는 외부 응답 원문 보관 등 제한적 용도로만 사용한다.
- 감사로그와 작업로그는 파티셔닝 검토 대상이다. 실제 적용은 [TBD].
- 삭제는 soft delete 컬럼과 파기 배치를 조합한다.

## 9.2 핵심 테이블 제안

| 테이블 | 설명 |
|--------|------|
| users | 사용자 |
| meetings | 회의 메타데이터 |
| meeting_participants | 회의 참여자 |
| audio_assets | 음성 자산 메타정보 |
| transcript_versions | 전사 버전 헤더 |
| transcript_segments | 전사 세그먼트 |
| speakers | 화자 |
| summary_documents | 요약 문서 |
| action_items | 액션아이템 |
| share_permissions | 공유 권한 |
| processing_jobs | 비동기 작업 |
| notifications | 알림 |
| audit_logs | 감사로그 |

## 9.3 테이블별 주요 컬럼 초안

### users

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 사용자 ID |
| email | varchar | unique, not null | 이메일 |
| password_hash | varchar | not null | 비밀번호 해시 |
| name | varchar | not null | 이름 |
| role | varchar | not null | user/admin |
| status | varchar | not null | active/suspended/deleted |
| created_at | timestamptz | not null | 생성일시 |
| updated_at | timestamptz | not null | 수정일시 |
| deleted_at | timestamptz | null | 삭제일시 |

### meetings

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 회의 ID |
| owner_id | uuid | FK users.id | 소유자 |
| title | varchar | not null | 제목 |
| scheduled_at | timestamptz | null | 예정일시 |
| language | varchar | not null | 언어 |
| source_type | varchar | not null | live/upload |
| status | varchar | not null | 회의 상태 |
| current_transcript_version_id | uuid | null | 최신 전사 버전 |
| created_at | timestamptz | not null | 생성일시 |
| updated_at | timestamptz | not null | 수정일시 |
| deleted_at | timestamptz | null | 삭제일시 |

### audio_assets

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 음성 자산 ID |
| meeting_id | uuid | FK meetings.id | 연결 회의 |
| storage_key | varchar | not null | 객체스토리지 키 |
| mime_type | varchar | not null | 파일 타입 |
| size_bytes | bigint | not null | 파일 크기 |
| duration_sec | integer | null | 길이 |
| status | varchar | not null | 업로드/처리 상태 |
| checksum | varchar | null | 무결성 검증값 |
| created_at | timestamptz | not null | 생성일시 |

### transcript_versions

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 버전 ID |
| meeting_id | uuid | FK meetings.id | 회의 ID |
| version_no | integer | not null | 버전 번호 |
| source_type | varchar | not null | stt/manual |
| status | varchar | not null | draft/generated/edited/confirmed |
| created_by | uuid | FK users.id | 생성자 |
| created_at | timestamptz | not null | 생성일시 |

### transcript_segments

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 세그먼트 ID |
| transcript_version_id | uuid | FK transcript_versions.id | 버전 ID |
| speaker_id | uuid | FK speakers.id | 화자 ID |
| start_ms | integer | not null | 시작 시각 |
| end_ms | integer | not null | 종료 시각 |
| text | text | not null | 전사 텍스트 |
| confidence | numeric | null | 신뢰도 [TBD] |
| seq_no | integer | not null | 정렬 순서 |

### summary_documents

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 요약 ID |
| meeting_id | uuid | unique FK meetings.id | 회의 ID |
| transcript_version_id | uuid | FK transcript_versions.id | 기준 버전 |
| status | varchar | not null | pending/generating/completed/failed/outdated |
| summary_text | text | null | 요약 |
| decisions_text | text | null | 결정사항 |
| risks_text | text | null | 리스크 |
| generated_at | timestamptz | null | 생성일시 |

### processing_jobs

| 컬럼 | 타입 | 제약 | 설명 |
|------|------|------|------|
| id | uuid | PK | 작업 ID |
| meeting_id | uuid | FK meetings.id | 회의 ID |
| audio_asset_id | uuid | FK audio_assets.id | 음성 ID |
| job_type | varchar | not null | 작업 유형 |
| status | varchar | not null | queued/running/succeeded/failed/canceled |
| attempt_count | integer | not null default 0 | 재시도 횟수 |
| idempotency_key | varchar | null | 중복 방지 키 |
| error_category | varchar | null | 에러 분류 |
| error_message | text | null | 내부 에러 메시지 |
| created_at | timestamptz | not null | 생성일시 |
| started_at | timestamptz | null | 시작일시 |
| finished_at | timestamptz | null | 종료일시 |

## 9.4 인덱스 권장안

| 테이블 | 인덱스 |
|--------|--------|
| users | unique(email), index(status) |
| meetings | index(owner_id, created_at desc), index(status), index(deleted_at) |
| audio_assets | index(meeting_id), index(status) |
| transcript_versions | unique(meeting_id, version_no) |
| transcript_segments | index(transcript_version_id, seq_no), index(speaker_id) |
| summary_documents | unique(meeting_id), index(status) |
| processing_jobs | index(status, job_type), index(meeting_id), index(created_at) |
| audit_logs | index(actor_user_id), index(resource_type, resource_id), index(created_at) |

## 9.5 검색 설계 제안

| 옵션 | 설명 | 추천 |
|------|------|------|
| [OPTION A] PostgreSQL Full Text Search | 초기 운영 단순, 인프라 적음 | MVP/초기 상용 추천 |
| [OPTION B] Elasticsearch/OpenSearch | 대규모 검색/분석 유리 | 트래픽 증가 후 검토 |

[ASSUMPTION] 초기 상용서비스는 PostgreSQL FTS로 시작하고, 검색 품질/규모 이슈 시 외부 검색엔진으로 확장한다.

---

## 10. API 초안

## 10.1 인증

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/auth/signup | POST | 회원가입 |
| /api/v1/auth/login | POST | 로그인 |
| /api/v1/auth/refresh | POST | 토큰 갱신 |
| /api/v1/auth/logout | POST | 로그아웃 |

## 10.2 회의

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/meetings | GET | 회의 목록 |
| /api/v1/meetings | POST | 회의 생성 |
| /api/v1/meetings/{meetingId} | GET | 회의 상세 |
| /api/v1/meetings/{meetingId} | PATCH | 회의 메타 수정 |
| /api/v1/meetings/{meetingId} | DELETE | 회의 삭제 요청 |

## 10.3 녹음/업로드

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/meetings/{meetingId}/recordings/start | POST | 녹음 시작 |
| /api/v1/meetings/{meetingId}/stream/chunks | POST | 오디오 청크 업로드 |
| /api/v1/meetings/{meetingId}/recordings/stop | POST | 녹음 종료 |
| /api/v1/audio/upload-url | POST | 업로드 URL 발급 |
| /api/v1/audio/complete | POST | 업로드 완료 통지 |

## 10.4 전사/화자/요약

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/meetings/{meetingId}/transcripts | GET | 전사 조회 |
| /api/v1/meetings/{meetingId}/transcripts | PUT | 전사 수정 |
| /api/v1/meetings/{meetingId}/speakers/{speakerId} | PATCH | 화자명 수정 |
| /api/v1/meetings/{meetingId}/summary | POST | 요약 생성 |
| /api/v1/meetings/{meetingId}/summary | GET | 요약 조회 |

## 10.5 공유/검색

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/meetings/{meetingId}/shares | GET | 공유 목록 |
| /api/v1/meetings/{meetingId}/shares | POST | 공유 권한 생성 |
| /api/v1/meetings/{meetingId}/shares/{shareId}/revoke | POST | 공유 철회 |
| /api/v1/search | GET | 검색 |

## 10.6 관리자

| API | Method | 설명 |
|-----|--------|------|
| /api/v1/admin/dashboard | GET | 관리자 대시보드 |
| /api/v1/admin/users | GET | 사용자 목록 |
| /api/v1/admin/users/{userId} | PATCH | 사용자 상태 변경 |
| /api/v1/admin/meetings | GET | 회의 목록 |
| /api/v1/admin/meetings/{meetingId} | GET | 회의 상세 |
| /api/v1/admin/meetings/{meetingId}/delete | POST | 삭제 처리 |
| /api/v1/admin/jobs | GET | 작업 목록 |
| /api/v1/admin/jobs/{jobId}/retry | POST | 작업 재처리 |
| /api/v1/admin/policies | GET | 정책 조회 |
| /api/v1/admin/policies | PUT | 정책 수정 |
| /api/v1/admin/audit | GET | 감사로그 조회 |

---

## 11. 상용서비스 보안 설계

## 11.1 인증/인가

- 사용자 인증은 access token + refresh token 구조를 기본안으로 둔다.
- refresh token 저장 방식은 httpOnly cookie 또는 서버 저장형 세션 중 선택 필요하다. [TBD]
- 모든 리소스 접근은 소유권 또는 공유 권한 검사를 수행한다.
- 관리자 API는 별도 role guard를 적용한다.
- 공유 링크 접근은 일반 로그인 세션과 별도 권한 흐름으로 처리한다.

## 11.2 파일 보안

- 업로드는 signed URL 기반으로 처리한다.
- 파일 타입과 크기는 업로드 전후 모두 검증한다.
- 저장소 버킷은 private로 유지한다.
- 다운로드 또는 재생 URL은 단기 서명 URL로 제공한다.
- 악성 파일 검사 도입 여부는 [TBD]이지만 상용서비스에서 권장한다.

## 11.3 데이터 보안

- 비밀번호는 강한 해시 알고리즘 사용. 구체 값은 [백엔드정의]
- DB 연결은 TLS 적용 가능 환경 권장
- PII는 로그에 직접 남기지 않는다.
- 감사로그 metadata는 민감정보 마스킹 후 저장한다.
- 원본 음성 접근은 최소 권한 원칙을 적용한다.

## 11.4 운영 보안

- 관리자 계정 MFA는 상용서비스에서 강력 권장 [TBD]
- 운영 환경 접근은 VPN 또는 사설망 기준 권장
- Docker 이미지 취약점 스캔 수행
- 시크릿은 env 파일 직접 커밋 금지, 별도 secret store 사용 권장

---

## 12. 비동기 작업 및 장애 대응 문서

## 12.1 작업 처리 원칙

- 업로드 완료 후 즉시 전사 작업 생성
- 전사 완료 후 화자 분리 작업 생성
- 전사/화자 결과 안정화 후 요약 생성 가능 상태로 전환
- 각 작업은 독립 재시도 가능해야 한다
- 실패 작업은 관리자 화면에서 재처리 가능해야 한다

## 12.2 재시도 정책

| 작업 | 재시도 기본 원칙 |
|------|------------------|
| STT 호출 | 일시 오류 시 재시도, 영구 오류 시 failed |
| LLM 요약 | 일시 오류 시 재시도, 입력 이상 시 failed |
| 알림 발송 | 채널 오류 시 재시도 |
| 삭제 배치 | 저장소/API 실패 시 재시도 |

재시도 횟수와 백오프는 [TBD]로 두되, 무한 재시도는 금지한다.

## 12.3 장애 시나리오

| 시나리오 | 대응 |
|----------|------|
| STT 공급자 장애 | 작업 failed 또는 대기, 관리자 재처리 |
| LLM 응답 지연 | summary_generate timeout 후 재시도 |
| 객체스토리지 업로드 실패 | 업로드 재시도, orphan asset 정리 배치 |
| DB 연결 장애 | API fail-fast, readiness 실패 |
| Redis 장애 | 큐 처리 중단, 쓰기 제한 또는 degrade 모드 [TBD] |

---

## 13. 운영 / 배포 문서

## 13.1 환경 분리

| 환경 | 목적 |
|------|------|
| local | 개발자 로컬 |
| dev | 통합 개발 |
| staging | 운영 전 검증 |
| prod | 상용 운영 |

## 13.2 배포 원칙

- web, api, worker는 독립 배포 가능해야 한다.
- DB 마이그레이션은 앱 배포와 분리된 단계로 실행한다.
- 롤백 가능한 이미지 태그를 유지한다.
- staging에서 외부 API mock 또는 제한 계정을 사용한다. [TBD]

## 13.3 Docker 운영 전략

| 항목 | 원칙 |
|------|------|
| 이미지 빌드 | CI에서 단일 빌드 |
| 태깅 | semver + git sha |
| 레지스트리 | 사설 또는 클라우드 레지스트리 [TBD] |
| 헬스체크 | /health, /ready 분리 |
| 로그 | stdout 구조화 로그 |
| 타임존 | UTC 저장, UI에서 로컬 변환 |

---

## 14. NFR 상세

| 항목 | 목표/방향 |
|------|-----------|
| 접근성 | 주요 폼과 테이블은 키보드 탐색 가능해야 함 |
| 성능 | 대용량 전사문 렌더링 시 가상 스크롤 사용 |
| 확장성 | worker 수평 확장 가능 구조 |
| 신뢰성 | 작업 실패 재처리 가능 |
| 보안 | 리소스 단위 권한, 업로드 검증, 감사로그 필수 |
| 관측성 | request_id, job_id 단위 추적 |
| 백업 | DB 백업 및 복구 절차 필요 [TBD] |
| 데이터 삭제 | soft delete + physical delete 배치 분리 |
| 국제화 | UI 다국어 리소스 분리 |
| 운영성 | 관리자 대시보드와 작업 관리 화면 제공 |

---

## 15. 개발 우선순위 제안

### Phase 1. 기반 구축
- 모노레포 구성
- Docker 개발 환경
- PostgreSQL/Redis 연결
- 인증/권한 기초
- 공통 에러/로깅/감사 구조

### Phase 2. 핵심 사용자 기능
- 회의 생성/목록/상세
- 파일 업로드
- 브라우저 녹음
- 전사 조회
- 전사 편집
- 요약 생성

### Phase 3. 운영 기능
- 관리자 대시보드
- 작업 재처리
- 사용자 관리
- 정책 관리
- 감사로그 조회

### Phase 4. 상용 안정화
- rate limit
- 관측성
- 비용 통제
- 삭제 배치
- 보안 강화
- 장애 복구 절차

---

## 16. Gap Register

| ID | Gap | 영향도(H/M/L) | 질문(결정 필요) | 옵션/가정 | 결정 필요자 |
|----|-----|---------------|-----------------|-----------|-------------|
| D001 | 백엔드 프레임워크 확정 | M | NestJS로 표준화할지? | [OPTION A] NestJS / [OPTION B] Fastify | 개발 |
| D002 | 실시간 전사 전송 방식 | H | HTTP chunk 기반으로 갈지, WebSocket을 도입할지? | [OPTION A] HTTP chunk + SSE / [OPTION B] WebSocket | 개발 |
| D003 | 인증 세션 방식 | H | JWT+Refresh로 갈지, 서버 세션으로 갈지? | [OPTION A] JWT / [OPTION B] Session | 개발 |
| D004 | 객체스토리지 선택 | H | S3 호환 스토리지를 사용할지? | [ASSUMPTION] S3 호환 사용 | 개발 |
| D005 | 검색 엔진 범위 | M | PostgreSQL FTS로 시작할지, 외부 검색엔진을 초기 도입할지? | [OPTION A] PostgreSQL FTS / [OPTION B] OpenSearch | 개발 |
| D006 | 운영 배포 환경 | H | Docker Compose 기반 단일 서버로 시작할지, K8s까지 고려할지? | [OPTION A] Compose/VM / [OPTION B] Kubernetes | 개발 |
| D007 | 관리자 MFA | M | 관리자 계정에 MFA를 MVP부터 적용할지? | [OPTION A] 적용 / [OPTION B] 후속 적용 | 운영 |
| D008 | 악성 파일 검사 | M | 업로드 파일에 보안 스캔을 적용할지? | [OPTION A] 적용 / [OPTION B] 미적용 | 보안 |
| D009 | 요약 생성 파이프라인 | H | 단일 프롬프트로 생성할지, summary/decision/action을 분리할지? | [OPTION A] 단일 / [OPTION B] 분리 파이프라인 | 개발 |
| D010 | DB 운영 형태 | H | 운영 DB를 컨테이너로 직접 운영할지, 매니지드 PostgreSQL을 사용할지? | [OPTION A] 매니지드 / [OPTION B] self-hosted | 개발 |

## 17. 최종 제안

상용서비스 버전으로 진행한다면, 기존 기획은 방향성은 적절하지만 다음 5가지는 반드시 수정·확정 후 개발에 들어가는 것이 안전하다.

1. **Whisper/STT/화자분리 처리 파이프라인 분리**
2. **공유/권한/관리자 열람 정책 구체화**
3. **원본 음성 보관·삭제 정책 확정**
4. **비동기 작업 큐 및 재처리 정책 확정**
5. **실시간 전사 전송 방식과 요약 재생성 정책 확정**

현재 기술 조합인 **Vite + React + PostgreSQL + Docker**는 충분히 상용서비스에 적합하다. 다만 상용 수준을 만족하려면 실제 운영 구조는 다음 기준을 권장한다.

- 프론트엔드: Vite + React + TypeScript
- 백엔드: NestJS + TypeScript
- DB: PostgreSQL
- 큐/캐시: Redis
- 스토리지: S3 호환 객체스토리지
- 배포: Docker 기반, 운영은 매니지드 DB 우선
- 처리: API + Worker 분리
- 관측성: 로그 + 메트릭 + 오류추적 도입

이 문서는 상용서비스용 개발 문서의 기준 초안이며, 구현 착수 전 API Contract 상세, DB DDL, Dockerfile/Compose 실문서, CI/CD 문서가 후속으로 연결되어야 한다.
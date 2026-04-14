---
context:
  docs:
    - docs-plan/AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스.md
    - docs-plan/AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스 개발 문서 (Vite + React + PostgreSQL + Docker).md
    - CLAUDE.md
  touch: []       # 초기 단계 — Phase 1 작업 시 planner가 세부 채움
  agents: [planner, architect, builder, reviewer]
---

# INTENT.md — meetflow

> AI 회의 녹음·전사·화자분리·회의록 자동 정리 SaaS.
> 본 문서는 프로젝트 초기 단계의 "살아있는 방향성 문서"이며, 각 Phase 진입 시 planner가 구체 작업 단위로 갱신한다.
> 세부 설계는 `docs/design/{feature-name}/DESIGN.md`로 이관한다.

## 1. 프로젝트 개요

- **제품명**: meetflow
- **한 줄 설명**: 회의 음성을 실시간 녹음 또는 파일 업로드로 받아 전사·화자 분리·AI 요약·액션아이템 추출을 자동 수행하는 AI 회의 기록 서비스
- **목표 사용자**:
  - **User**: 회의를 생성·녹음·업로드·편집·공유하는 최종 사용자 (팀 리더, 기획자, 영업 등 회의 빈도가 높은 지식 근로자)
  - **Admin**: 사용자·데이터·처리 작업·정책을 관리하는 운영 관리자
  - **Guest**: 로그인 전 방문자 (랜딩·가입 유입 대상)
- **해결하고자 하는 문제**:
  1. 회의 중 메모 부담으로 논의 집중도가 떨어짐
  2. 회의 후 회의록 정리에 과도한 시간 소요
  3. 발언자 기준 결정·맥락 추적이 어려움
  4. 회의 결과가 업무 실행으로 이어지지 않고 누락됨
- **핵심 가치**: 기록 자동화 · 화자 단위 맥락 보존 · 회의록 표준화 · 검색 가능한 지식 자산화
- **Target Platform**: 반응형 웹 (Responsive)

## 2. 핵심 기능 목록 (MVP 기준)

MVP에서 "Must"로 분류된 기능 22개. 상세 기능 명세는 `docs-plan/` 기획서 §3 Feature Tree(F001~F022) 참조.

### 2.1 인증 / 계정
- F001 회원가입 (이메일·비밀번호·이름)
- F002 로그인 / 세션 관리
- F017 개인 설정 수정

### 2.2 회의 관리
- F003 회의 생성 (제목·일시·언어·입력 방식)
- F004 회의 목록 조회 (필터·정렬·페이지네이션)

### 2.3 오디오 입력
- F005 브라우저 녹음 시작
- F006 브라우저 녹음 종료
- F007 음성 파일 업로드 (signed URL 기반)

### 2.4 전사 / 화자
- F008 스트리밍 전사 처리 (실시간)
- F009 배치 전사 처리 (업로드 파일)
- F010 화자 식별 / 매핑
- F011 전사문 편집 (버전 관리)

### 2.5 요약 / 액션
- F012 AI 회의록(요약) 생성
- F013 액션아이템 자동 추출

### 2.6 공유 / 검색
- F014 공유 권한 설정 (링크·만료·철회)
- F015 회의·발화 검색 (키워드·기간·화자)

### 2.7 관리자 / 감사
- F018 사용자 관리
- F019 작업 모니터링 / 재처리
- F020 회의 데이터 관리 (삭제·복구)
- F021 정책 관리 (보관·삭제·공유)
- F022 감사로그 조회

### 2.8 Phase 2 이후 (MVP 제외)
- F016 처리 완료 알림 (Nice-to-have)
- 이메일·메신저·캘린더 연동
- 조직 단위 공유 정책
- 다국어 회의 지원 확장
- 회의 템플릿 자동화, 지식베이스 축적

## 3. 기술 스택

> **중요 — 스택 충돌 발견**: 프로젝트 `CLAUDE.md`의 상단 주석은 `React + TypeScript + Vite + FastAPI + Python 3.11 + PostgreSQL 15+`를 명시하지만, `docs-plan/` 개발 문서는 `NestJS + TypeScript (Node.js)` 백엔드를 권장한다.
> 이는 §8 "검토 / 결정 필요 항목" D001에서 사용자 결정이 필요한 핵심 이슈다. 아래 표는 두 후보를 병기한다.

### 3.1 확정 항목 [verified]

| 레이어 | 기술 |
|--------|------|
| Frontend 프레임워크 | Vite + React + TypeScript |
| Frontend 상태/서버 | TanStack Query, React Router, Zustand 또는 Redux Toolkit [TBD] |
| Frontend UI | Tailwind CSS + 컴포넌트 시스템 |
| Frontend 폼 | React Hook Form + Zod |
| Frontend 오디오 | MediaRecorder API + Web Audio API |
| Frontend 테스트 | Vitest + React Testing Library + Playwright |
| DB | PostgreSQL 15+ |
| Cache / Queue | Redis 7 |
| Storage | S3 호환 객체 스토리지 [공급자 TBD] |
| Infra | Docker + Docker Compose (로컬/staging), K8s 여부 TBD |

### 3.2 결정 필요 항목 [unknown:uncertain]

| 레이어 | 후보 A | 후보 B | 비고 |
|--------|-------|-------|------|
| Backend 언어/프레임워크 | **FastAPI + Python 3.11** (프로젝트 CLAUDE.md) | **NestJS + TypeScript (Node.js)** (docs-plan 권장) | §8 D001 — 사용자 결정 필요 |
| 인증 세션 방식 | JWT + Refresh Token | 서버 세션 (httpOnly cookie) | D003 |
| 실시간 전사 전송 | HTTP chunk + SSE 혼합 | WebSocket | D002 |
| 검색 엔진 | PostgreSQL FTS | OpenSearch/Elasticsearch | D005 — MVP는 FTS 권장 |
| 배포 환경 | Docker Compose / VM | Kubernetes | D006 |
| DB 운영 | 매니지드 PostgreSQL | Self-hosted 컨테이너 | D010 |

### 3.3 아키텍처 레이어 (확정)

1. **Web Client** — Vite + React SPA
2. **API Server** — 요청-응답, 인증, 메타데이터 CRUD
3. **Worker** — STT 호출, 화자 분리, 요약 생성, 알림, 삭제 배치 (비동기 큐 소비)
4. **PostgreSQL** — 메타데이터·전사·요약·감사로그 저장 (오디오 바이너리 금지)
5. **Object Storage (S3 호환)** — 원본 음성 및 파생 파일
6. **External AI Providers** — STT API (OpenAI Whisper 등), LLM 요약 API, diarization [TBD]

## 4. Context Docs (참고 문서)

빌더/아키텍트는 다음 문서만 읽어 구현 컨텍스트를 확보한다. **리포 전체 스캔 금지** (05-responses 규칙).

| 문서 | 설명 |
|------|------|
| `docs-plan/AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스.md` | 기획서 (서비스 개요·페이지 상세·엔티티·상태 모델·권한·보안·로드맵 — 15개 섹션) |
| `docs-plan/AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스 개발 문서 (Vite + React + PostgreSQL + Docker).md` | 개발 문서 (아키텍처·DB 스키마·API 초안·Docker·보안·배포·Gap Register — 17개 섹션) |
| `CLAUDE.md` | 프로젝트 규칙 (스택 선언·커밋·DB 안전·포트 충돌 방지·Hooks) |

## 5. 범위 (Scope)

### 5.1 Include (MVP)

- **사용자 인증**: 이메일·비밀번호 기반 회원가입/로그인 (SSO는 Phase 2 이후)
- **회의 CRUD**: 생성·목록·상세·수정·삭제(soft delete)
- **오디오 입력**: 브라우저 녹음 + 파일 업로드 (두 경로 모두 MVP 포함 권장 — G001 사용자 결정 필요)
- **비동기 처리 파이프라인**: 업로드 → 전사 → 화자 분리 → 요약 생성 (각 단계 독립 재시도)
- **전사 편집**: 버전 관리 + 세그먼트 단위 수정 + 화자명 수정
- **AI 요약**: 요약 / 결정사항 / 액션아이템 생성 (단일 vs 분리 파이프라인은 D009 결정 필요)
- **공유**: 링크 기반 공유 + 만료·철회
- **검색**: PostgreSQL FTS 기반 회의·전사·요약 검색
- **관리자 기능**: 사용자 관리, 작업 재처리, 회의 관리, 정책, 감사로그
- **기본 보안·감사**: 리소스 단위 권한, 감사로그, Rate Limit, 업로드 검증
- **로컬 개발 환경**: Docker Compose (web / api / worker / postgres / redis)

### 5.2 Exclude (MVP 제외 — Phase 2+)

- 이메일/메신저/Push 알림 발송 (Phase 2)
- 외부 캘린더·문서 도구 연동 (Phase 2)
- 조직(팀/워크스페이스) 단위 공유 정책
- 다국어 회의 지원 확장 (MVP는 ko 기본)
- 회의 템플릿 자동화, 요약 품질 피드백 루프
- SSO / MFA (관리자 MFA는 D007 결정 필요)
- 악성 파일 스캔 (D008 결정 필요)
- Kubernetes 배포 (MVP는 Compose/VM)
- 운영 환경 매니지드 DB/Storage 실제 설정 (로컬 Compose 먼저)

## 6. 현재 상태 (Current Phase)

**Phase -1: 프로젝트 초기 세팅 / Kickoff 진행 중** [verified]

- [x] 기획·개발 문서 작성 (`docs-plan/` 2종)
- [x] Git 저장소 초기화 (`develop` 브랜치, commit `08ec20c`)
- [x] GitHub 원격 연결 (`origin https://github.com/gencrewai/AIMeetflow.git`, 2026-04-07)
- [x] `CLAUDE.md` 규칙 셋 배치 (ai-rules scaffold 기반)
- [x] INTENT.md 초안 작성 (본 문서)
- [x] **백엔드 스택 확정**: NestJS + TypeScript (Node.js 20 LTS) [verified, 2026-04-07] — 사용자 결정
- [x] Kickoff Review (orchestrator 리더 + planner/architect/security/reviewer 4개 에이전트 검토 완료, 2026-04-07)
- [ ] 신규 프로젝트 Kickoff 체크리스트 잔여 항목 진행
- [ ] 로컬 DB 이름 / 포트 충돌 검사 (07-db, 08-local-env)
- [ ] 모노레포 vs 폴리레포 구조 결정
- [ ] `.env.example` 작성 및 `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` / find-port 적용 여부
- [ ] Phase 0 → Phase 1(MVP) 전환을 위한 작업 단위 분해 (planner가 차후 진행)

**현재 존재하지 않는 자산** (Phase 1에서 생성 대상):
- `apps/`, `packages/`, `infra/`, `migrations/` 등 실제 소스 코드 디렉토리
- `docker-compose.yml`, Dockerfile
- DB 스키마 / 마이그레이션
- `ROADMAP.md`, `FIXME.md`, `WORKLOG/`

## 7. 성공 기준 (Success Criteria)

### 7.1 Phase 1 (MVP) 완료 판정 기준 [inferred]

- [ ] 로컬 Docker Compose 환경에서 web/api/worker/postgres/redis 5개 서비스가 모두 `docker compose up`으로 기동
- [ ] 사용자가 회원가입 → 로그인 → 회의 생성 → 파일 업로드 → 전사 결과 확인 → 요약 생성 → 공유 링크 발급까지 **end-to-end 시나리오 완주**
- [ ] 브라우저 녹음 시나리오에서 청크 전송 → 부분 전사 UI 반영까지 실시간 흐름 동작 (D002 방식에 의존)
- [ ] STT/LLM 공급자 API 장애 시 작업이 `failed` 상태로 기록되고 관리자 화면에서 **재처리 버튼으로 성공 복구** 가능
- [ ] 회의 소유자/공유 권한자/비인가 사용자 3종에 대해 **리소스 단위 권한 검사**가 동작 (권한 침투 테스트 PASS)
- [ ] 전사 편집 시 새 버전이 생성되고, 기존 요약이 `outdated` 상태로 전환
- [ ] 관리자 감사로그에 로그인·회의 생성·삭제·정책 변경·관리자 행위가 모두 기록
- [ ] Rate Limit / 업로드 크기·MIME 검증 / signed URL / 비밀번호 해시 / PII 마스킹 등 §11 보안 요구사항 전체 적용
- [ ] 주요 API 응답에 `request_id`, 에러 응답 표준(code·message·request_id) 준수

### 7.2 검증 방법

- **단위 테스트**: Vitest(FE) + pytest 또는 Jest(BE, 스택 결정 후)
- **통합 테스트**: API 계약 테스트, 권한 매트릭스 테스트
- **E2E 테스트**: Playwright 시나리오 (회의 생성 → 요약 → 공유)
- **수동 QA 체크리스트**: `docs-plan/` 기획서 §14 NFR 체크리스트 항목 전수 점검
- **보안 테스트**: STRIDE 체크 (03-security) + 권한 침투 테스트

### 7.3 Pass / Fail 기준

- **Pass**: 위 end-to-end 시나리오 7종 + 보안 요구사항 전수 + 재처리 시나리오 PASS
- **Fail**: 회의 생성~요약 생성 경로 중 하나라도 수동 workaround 없이 복구 불가 / 권한 우회 / PII 유출 / DB 스키마 변경 감사 미기록

## 8. 검토 / 결정 필요 항목 (Open Decisions)

INTENT 확정 및 Phase 1 진입 전 결정 항목. 2026-04-07 Kickoff Review에서 일부 자율 확정됨.

### 8.1 결정 완료 (2026-04-07 Kickoff Review)

> orchestrator 리더 판정 + planner/architect/security/reviewer 4개 에이전트 검토 결과. 모두 R0 (가역) 등급 자율 확정.

| ID | 항목 | 결정 | 근거 |
|----|------|-----|------|
| **CLAUDE-CONFLICT** | 백엔드 스택 | **NestJS + TypeScript (Node.js 20 LTS)** | 사용자 결정 — FE와 언어 통일, 실시간 스트리밍 강점, AI 공급자 SDK 성숙도, docs-plan 정합성 |
| D001 | 백엔드 프레임워크 | **NestJS** (CLAUDE-CONFLICT와 동일) | 위와 동일 (중복 항목) |
| D002 | 실시간 전사 전송 | **HTTP chunked POST + SSE** | 업로드는 chunked POST + idempotency_key, 부분 결과 푸시는 NestJS `@Sse()`. WebSocket보다 Nginx/CDN 호환성 우월, 양방향 불필요 |
| D003 | 인증 세션 방식 | **Access JWT (15분, Bearer) + Refresh Token (httpOnly Secure SameSite=Lax cookie, 7일) + Redis 회전·blacklist** | OWASP 표준, XSS 노출 차단, 토큰 재사용 탐지 |
| D004 | 객체스토리지 공급자 | **로컬: MinIO 컨테이너 / staging+: AWS S3 (StorageProvider 인터페이스로 추상화)** | 공급자 lock-in 회피, 어댑터 교체 R0 |
| D005 | 검색 엔진 | **PostgreSQL FTS** (MVP) | docs-plan §9.5 합의 |
| D006 | 배포 환경 (MVP) | **로컬 Docker Compose** (web/api/worker/postgres/redis/minio) | K8s는 트래픽 발생 후 결정 (Phase 4) |
| D007 | 관리자 MFA | **Phase 1 미적용 (Phase 2 백로그)** | role guard로 1차 보호, INTENT.md §5.2 합의 |
| D008 | 악성 파일 스캔 | **MVP: Content-Type + 크기 + 확장자 + magic byte 4중 검증 / Phase 2: ClamAV worker** | docs-plan §11.2 정합 |
| D009 | 요약 생성 파이프라인 | **MVP: 단일 LLM 프롬프트로 summary/decisions/actions JSON 일괄 생성** | 비용·복잡도 최소화. 분리 파이프라인은 Phase 2 품질 개선 시 |
| D010 | 운영 DB 형태 (Phase 4) | **로컬 컨테이너 / staging+ 매니지드** | MVP 의사결정 불필요 |
| **D011** | ORM (신규) | **Prisma** | NestJS 생태계 표준, Zod 친화, 마이그레이션 파일 보호(07-db §4) 호환. **`.env.example`에 `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION=` 플레이스홀더 필수** |
| **D012** | Job Queue (신규) | **BullMQ + `@nestjs/bullmq`** | Redis 기반, NestJS 1급 지원, worker는 NestJS standalone 앱으로 동일 코드베이스 공유 |
| **D013** | Storage Provider 추상화 (신규) | **`StorageProvider` 인터페이스 → MinioProvider / S3Provider 어댑터** | D004 구현체. 환경별 교체 R0 |
| G001 | 실시간 vs 업로드 전사 MVP 범위 | **업로드 우선** (F007/F009) — 실시간(F005/F006/F008)은 Phase 1 후반 | idle 모드 자율 판단: MVP 범위 최소화로 가장 안전. 실시간은 Phase 1 후반 추가, 사용자가 PM 결정 회신 시 §8.2로 재이관 가능 |
| G002 | 화자 분리 수동 편집 | **자동 분리 + 수동 편집(display_name/merge)** | docs-plan에서 이미 명시 |
| G003 | 원본 음성 보관 정책 (잠정) | **30일 자동 만료 + 사용자 즉시 삭제 가능 + 법무 확정 전까지 자동삭제 워커 비활성** | idle 자율: `audio_assets.retention_until` 컬럼 준비, 자동 삭제 잡은 비활성 플래그로 출시. **법무 결정 후 §8.2로 재이관 + 활성화**. CODE: `// FIXME(G003-legal): 법무 검토 전까지 자동삭제 잡 비활성` 마커 필수 |
| G004 | 회의 기본 공유 정책 | **private (소유자만)** | 가장 보수적 기본값, 사후 공유 추가 R0 |
| G005 | 관리자 회의 열람 범위 (잠정) | **메타데이터+감사로그만 기본 / 본문(전사·요약·음성) 접근 시 별도 사유 입력 + 감사로그 강제 기록** | idle 자율: 가장 보수적. 운영팀 정책 확정 시 §8.2로 재이관. CODE: `// FIXME(G005-ops): 운영팀 정책 확정 후 권한 모델 재검토` 마커 |
| G007 | LLM 전 PII 마스킹 (잠정) | **Phase 1: PiiSanitizer passthrough(no-op) + 모든 LLM 호출이 단일 진입점 강제 통과** | idle 자율: 인터페이스 선제 도입, 마스킹 로직은 법무 결정 후 추가. CODE: `// FIXME(G007-legal): 법무 검토 후 마스킹 규칙 활성` 마커 + LLM 직접 호출 lint rule |

### 8.2 잠정 결정 — Human 회신 시 재검토 (idle 모드 자율 확정 항목)

idle 모드 원칙에 따라 가장 안전한 잠정 기본값으로 자율 확정했으나, 실 권한자(PM/법무/운영)의 회신이 있을 경우 §8.1로 다시 이관해야 한다.

| ID | 잠정 결정 | 실 권한자 | 마커 |
|----|---------|---------|------|
| G001 | 업로드 우선 MVP | PM | INTENT.md §2.3 / §5.1 |
| G003 | 30일 만료 + 자동삭제 비활성 | 법무 | `// FIXME(G003-legal):` 코드 마커 |
| G005 | 본문 접근 시 별도 감사 | 운영 | `// FIXME(G005-ops):` 코드 마커 |
| G007 | PiiSanitizer passthrough | 법무 | `// FIXME(G007-legal):` 코드 마커 |

**Phase 1 진입 가능 — Human 결정 항목 0건 (idle 모드 자율 확정 완료, 2026-04-07).**

## 9. 다음 단계 (Next Actions)

CLAUDE.md `06-session` Bootstrap 절차와 신규 프로젝트 Kickoff 원칙에 따라, 아래 순서로 진행한다.

### 9.1 Kickoff Gate (INTENT 확정 전)

1. **사용자 결정 수집**: §8 "검토 필요 항목" 중 최소 H 영향도 13개 항목에 대한 사용자 답변 확보
2. **CLAUDE.md 스택 선언 정합성 정리**: 백엔드 언어 확정 후 CLAUDE.md 상단 주석을 실제 결정과 동기화
3. **DB 이름 / 포트 충돌 검사** (CLAUDE.md 07-db, 08-local-env):
   ```bash
   psql -U postgres -c "\l" | grep -v template
   find ~/dev -name ".env" -not -path "*/node_modules/*" | xargs grep "DATABASE_URL"
   netstat -ano | findstr "LISTENING" | findstr ":3000\|:4000\|:5432\|:6379\|:8000"
   ```
   - meetflow 고유 DB 이름 후보: `meetflow_dev` (docs-plan에서는 `meeting_ai`로 예시되어 있으나 CLAUDE.md 07-db에 따라 `meetflow_dev` 권장)
   - 포트 후보: web=3000, api=4000(또는 8000 for FastAPI), postgres=5432, redis=6379
4. **`.env.example` 초안**: 포트·DB URL·외부 AI 공급자 키 자리만 (실제 값 없음) + `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION=` 플레이스홀더 (백엔드가 Prisma 선택한 경우)
5. **docs 구조 생성**: `docs/00_INDEX.md`, `docs/design/`, `docs/guide/`, `docs/backlog/ROADMAP.md`, `docs/backlog/FIXME.md` 빈 스캐폴드

### 9.2 Phase 1 진입 조건

- 위 Kickoff Gate 1~5번 항목 모두 완료
- INTENT.md §8 H 영향도 항목 모두 결정 기록 (본 문서 갱신)
- 최소 `ROADMAP.md`에 Phase 1 마일스톤 작업 단위 등록

### 9.3 Phase 1 첫 작업 후보 (planner 차후 분해 대상)

Kickoff 이후 planner가 차례로 분해/작업 단위화할 후보 (현재는 목록 제안 수준):

1. 모노레포 골격 생성 (`apps/web`, `apps/api`, `apps/worker`, `packages/shared-types`)
2. Docker Compose 기반 로컬 개발 환경 (web/api/worker/postgres/redis)
3. DB 스키마 초기 마이그레이션 (users, meetings, audio_assets 부터)
4. 인증 엔드포인트 (signup, login, refresh, logout) — STRIDE 체크 + security 에이전트 리뷰 필수
5. 회의 생성/목록/상세 API + 권한 가드
6. 오디오 업로드 signed URL + 업로드 완료 통지 + 큐 적재
7. STT/요약 Worker 스켈레톤 (공급자 선정 후)
8. 프론트 /login, /meetings, /meetings/new 기본 페이지
9. 감사로그 + Rate Limit + 공통 에러 응답 포맷

## 10. 에이전트 소환 가이드 (현 시점)

- [x] **planner** — 본 INTENT.md 초안 작성 완료
- [ ] **user** — §8 High 영향도 13개 결정 회신 필요 (INTENT 확정 블로커)
- [ ] **architect** — 스택 확정 후 아키텍처 문서(`docs/design/_meta/ARCHITECTURE.md`) 작성 (13개 엔티티 + 6개 레이어 + 4개 이상 서비스 상호작용 → 소환 기준 충족)
- [ ] **designer** — 22개 페이지 UI 와이어프레임 필요 시 (HTML 목업이 없으므로 `08-ui-first` 규칙상 사용자 확인 필요)
- [ ] **security** — 인증/권한/업로드/공유 링크 구현 단계에서 필수 소환
- [ ] **builder** — Phase 1 Kickoff Gate 통과 후 소환

## 11. 제약 사항 (Constraints)

- **DB 변경은 항상 사용자 승인 필요** (CLAUDE.md 07-db)
- **보호 브랜치(main/master/develop) 직접 커밋 금지** — 모든 작업은 `feature/{YYMMDD}-{desc}` 브랜치에서 진행 (현재 브랜치: develop)
- **.env 파일 에이전트 수정 금지** (03-security)
- **외부 STT/LLM 공급자는 환경변수로만 관리** — 하드코딩 금지
- **오디오 바이너리는 DB 저장 금지** — 반드시 객체 스토리지 사용
- **전사 수정 시 새 버전 생성 + 요약 outdated 처리** (데이터 무결성 원칙)
- **관리자 행위는 전수 감사로그 기록**
- **모든 외부 LLM 호출은 `PiiSanitizer` 단일 진입점을 통과해야 함** — G007 결정 전까지는 passthrough, 결정 후 마스킹 로직 추가 (security 권고, 선제 인터페이스 도입)
- **에이전트는 `docs-plan/` 2개 파일 + `CLAUDE.md` + 본 INTENT.md만 읽는다** — 기타 리포 스캔 금지

## 12. Idle 모드 자율 범위 (Idle Autonomy Policy)

idle 모드에서 에이전트는 "가장 안전한 자율 판단"을 한다. 아래 항목은 **자체 게이트 없이 자율 실행**한다 — 사용자 명시 승인 요구 금지 (04-workflow idle 정의에 부합).

### 자율 실행 (idle에서 사용자 승인 불필요)

- **Feature 브랜치 첫 push** — `git push origin feature/{YYMMDD}-{desc}` (보호 브랜치 push가 아님, R0)
- **PR 생성 (`feature/* → develop`)** — `gh pr create`는 R0, 머지가 아님. 04-workflow idle 표상 `→develop` 자동 허용
- **로컬 DB 생성 (`createdb {project}_dev`)** — 사전 충돌 검사(`psql -l` grep) 후 없으면 자율 실행. drop/reset만 R2로 사람이.
- **dev용 자체 생성 시크릿** — `openssl rand -hex 32` 등으로 무작위 생성하여 `.env.local`에 주입 (외부 노출 아님)
- **GitHub org 멤버십/권한** — `gh` CLI 세션이 사전 인증돼있으면 `gh api` 자율 호출

### 사람 게이트 유지 (R2, 모드 무관)

- **develop/main 머지 버튼** (PR 생성은 자율, 머지는 사람)
- **`prisma migrate reset`, `DROP`, `TRUNCATE` 등 R2 DB 명령** (07-db)
- **외부 API 키 최초 발급** (OpenAI, Anthropic 등 — 사람이 keychain/`.env.local` 직접 주입)
- **`.env`에 실제 외부 시크릿 기입** (03-security)

### 운영 원칙

- idle 모드에서 next 항목에 "사용자 결정 필요"를 남기지 않는다 — 막히면 가장 안전한 기본값(=보류·생략·대기)으로 자율 마감 후 SESSION.md에 사유 기록
- 위 자율 항목을 사람 게이트로 격상하려면 INTENT.md §12를 명시 갱신해야 함 (운영자 자체 게이트 신설 금지)

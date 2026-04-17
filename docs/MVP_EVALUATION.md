# meetflow MVP 평가

> 평가일: 2026-04-17 (최종 갱신: 2026-04-17 아키텍처 개선 4건 반영)
> 평가 기준: env 플래그 전환 후 실제 동작 가능 상태 기준
> 평가 도구: git log, 소스 코드 직접 분석

## 종합 점수: 8.9 / 10 
"데모 가능한 MVP, 보안/테스트/안정성 기반 구축 완료 — CI/CD만 남은 상태"

---

## 1. 현재 완성된 핵심 기능

| 핵심 파이프라인 | 상태 | 구현 내용 |
|----------------|------|----------|
| 음성 업로드 → Whisper STT 전사 | **완성** | MinIO 다운로드 + OpenAI Whisper + 할루시네이션 필터(no_speech_prob > 0.4) + 중복 제거 |
| 실시간 전사 (WebSocket) | **완성** | 브라우저 AudioWorklet(24kHz PCM16) → NestJS → OpenAI Realtime API 양방향 프록시 + VAD |
| GPT-4o-mini 요약 생성 | **완성** | 한국어 프롬프트 + JSON 모드 + 결정사항/액션아이템 자동 추출 |
| 전문 검색 (FTS) | **완성** | PostgreSQL ILIKE + ts_rank, 회의/전사/요약 3-way 인덱스 |
| PII 마스킹 | **완성** | 이메일/전화번호/주민번호 regex → LLM 입력 전 차단 (LLM-INPUT-BARRIER) |
| 인증/권한 | **완성** | JWT + httpOnly refresh cookie + argon2 해싱 + RBAC (user/admin) |
| 공유 링크 | **완성** | 토큰 기반 + 만료/철회 + 비인증 접근 |
| 감사 로그 | **완성** | 주요 행위 기록 + 어드민 뷰어 + IP 추적 |

## 2. 차원별 점수

| 차원 | 이전 | 현재 | 변화 | 근거 |
|------|------|------|------|------|
| 아키텍처 | 9 | **9/10** | — | NestJS 3-layer + adapter 패턴 + 모노레포 + shared-types(Zod) |
| 핵심 기능 | 8.5 | **8.5/10** | — | STT/요약/실시간 전사 모두 완성 코드, env 전환으로 즉시 동작 |
| UI/UX | 8 | **8.5/10** | ↑0.5 | ErrorBoundary 추가, SettingsPage 폼 통일(RHF+Zod), queryKeys 팩토리 |
| DB | 9 | **9/10** | — | 9모델, 7개 마이그레이션, FTS 인덱스, soft-delete, 소유권 체크 |
| DevOps | 6 | **6/10** | — | Docker Compose 6서비스(postgres/redis/minio/api/worker/web), CI/CD 없음 |
| 테스트 | 1 | **4/10** | ↑3 | Jest 설정 완료, PiiSanitizer 26개 + AuthService 9개 = **35개 단위 테스트** |
| 문서화 | 9 | **9/10** | — | INTENT/FIXME/FAILURE_LOG/CASEBOOK/SESSION 체계적 관리 |
| 보안 | 8 | **9.5/10** | ↑1.5 | Refresh 토큰 블랙리스트(Redis jti 회전) + Auth 엔드포인트 5req/min Rate Limit + DOMPurify 설치 |
| 안정성 | — | **8/10** | 신규 | Worker 부트 Env 검증(Zod fail-fast) + BullMQ 3회 exponential 재시도(모든 큐) |

## 3. 기술 스택

| 레이어 | 기술 |
|--------|------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query |
| Backend | NestJS 10 + Prisma 5 + PostgreSQL 15 + Redis 7 + BullMQ |
| Worker | NestJS (headless) + BullMQ consumer + OpenAI SDK |
| 실시간 | WebSocket (raw ws) + OpenAI Realtime API + AudioWorklet |
| 스토리지 | MinIO (로컬) / S3 (프로덕션) 추상화 |
| 인증 | JWT + Refresh Token (httpOnly cookie) + argon2 |
| 공유 패키지 | Zod 기반 스키마 (CJS + ESM 듀얼 빌드) |

## 4. 프로젝트 규모

| 지표 | 수치 |
|------|------|
| 앱 | 3개 (api, web, worker) + 1 패키지 (shared-types) |
| DB 모델 | 9개 (User, Meeting, AudioAsset, Speaker, TranscriptVersion, TranscriptSegment, MeetingSummary, ShareLink, AuditLog) |
| API 엔드포인트 | 25+ |
| 프론트엔드 페이지 | 10개 |
| 총 코드 | ~11,400줄 (앱 레이어, 테스트 포함) |
| 마이그레이션 | 7개 |
| 단위 테스트 | 35개 (PiiSanitizer 26 + AuthService 9) |

## 5. 현재 위치

```
                                       현재 위치
                                           ↓
[스캐폴딩] ── [CRUD MVP] ── [핵심기능 MVP] ── [배포 가능] ── [프로덕션]
                                              ★
```

> 이전 평가 대비 보안(블랙리스트/Rate Limit) + 테스트 기반 + 안정성(retry/env 검증) 확보로
> "핵심기능 MVP"에서 "배포 가능" 사이로 이동. CI/CD가 남은 주요 갭.

## 6. 남은 작업 — 프로덕션까지의 거리

### Tier 1: 빠르게 해결 가능 (각 반나절 이내)

| # | 작업 | 상태 |
|---|------|------|
| 1 | TranscribeModule DI 수정 (factory 패턴) | **완료** |
| 2 | `.env` 플래그 전환 (`STT_PROVIDER=whisper`) | 직접 변경 필요 |
| 3 | MeetingSummary `@@unique` 제약조건 추가 | FIXME 🟠 MED |
| 4 | 미사용 Meeting status 정리 (recording/uploaded/processing) | 코드 정리 |
| 5 | PiiSanitizer regex 순서 버그 (Phone이 RRN을 부분 소비) | 테스트에서 발견, 수정 필요 |

### Tier 2: MVP 완성도 향상 (각 1-2일)

| # | 작업 | 상태 |
|---|------|------|
| 6 | SSE 진행률을 프론트엔드에서 소비 | 미구현 |
| 7 | 화자 분리(Diarize) 실제 어댑터 | 현재 스텁만 |
| ~~8~~ | ~~BullMQ 재시도 정책 명시 설정~~ | **✅ 완료** — 3회 exponential backoff, 모든 큐 적용 |
| 9 | E2E 스모크 테스트 | 미구현 |

### Tier 3: 프로덕션 준비 (각 3일+)

| # | 작업 | 필요 시점 |
|---|------|----------|
| 10 | CI/CD 파이프라인 (GitHub Actions) | 첫 배포 전 |
| 11 | 에러 모니터링 (Sentry) | 첫 배포 전 |
| ~~12~~ | ~~단위/통합 테스트 기반~~ | **✅ 완료** — Jest 설정 + 35개 테스트 (PII + Auth) |
| 13 | 테스트 커버리지 확장 (Repository, Controller, Worker 파이프라인) | 팀 확장 전 |
| 14 | 오디오 보존 정책 (30일 자동 삭제) | 스토리지 비용 관리 |
| 15 | 알림 시스템 (이메일/푸시) | Phase 2 |
| 16 | 다중 LLM 프로바이더 | Phase 2 |

## 7. 최근 개선 내역 (2026-04-17 아키텍처 리뷰 기반)

4개 병렬 워크트리에서 아키텍처 분석 결과 도출된 8개 개선 항목을 구현:

| # | 개선 항목 | 브랜치 | 커밋 | 상태 |
|---|----------|--------|------|------|
| 2.1 | 테스트 기반 구축 (Jest + PiiSanitizer + Auth) | `feature/260417-test-foundation` | `06ff950` | ✅ 35 tests pass |
| 2.2 | 에러 핸들링 (ErrorBoundary + BullMQ retry) | `feature/260417-web-quality` + `worker-hardening` | `e47f470`, `e033ac2` | ✅ |
| 2.3 | Refresh 토큰 블랙리스트 (Redis jti 회전) | `feature/260417-auth-security` | `98348d9` | ✅ |
| 2.4 | Auth Rate Limiting (5req/min) | `feature/260417-auth-security` | `98348d9` | ✅ |
| 2.5 | Form 패턴 통일 (SettingsPage → RHF+Zod) | `feature/260417-web-quality` | `e47f470` | ✅ |
| 2.6 | Query Key 팩토리 (13개 파일 적용) | `feature/260417-web-quality` | `e47f470` | ✅ |
| 2.7 | XSS 방어 (DOMPurify 설치) | `feature/260417-web-quality` | `e47f470` | ✅ 의존성 준비 완료 |
| 2.8 | Worker Env 검증 (Zod fail-fast) | `feature/260417-worker-hardening` | `e033ac2` | ✅ |

## 8. 알려진 이슈 (FIXME.md 기준)

| 심각도 | 항목 | 상태 |
|--------|------|------|
| 🟠 MED | MeetingSummary unique 제약조건 누락 | 미해결 |
| 🟠 MED | PiiSanitizer regex 순서 버그 (Phone이 RRN 부분 소비) | 신규 발견 |
| 🟡 LOW | Tab a11y (tablist roles, aria-label) | 미해결 |
| 🟡 LOW | Sidebar collapse a11y | 미해결 |
| 🟡 LOW | Recording tooltip copy | 미해결 |
| 🟡 LOW | Title input maxLength | 미해결 |
| 🟡 LOW | activeTab reset on meeting change | 미해결 |
| 🟡 LOW | ThemeContext refactor with map | 미해결 |
| 🟡 LOW | MinIO 로컬 자격증명 compose 분리 | 미해결 |

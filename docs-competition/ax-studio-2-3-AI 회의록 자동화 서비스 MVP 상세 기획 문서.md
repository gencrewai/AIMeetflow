---

# PART 5: 권한 & 에러 & 정책

---

## 9. 권한 매트릭스

### 9.1 리소스 × 역할 CRUD 매트릭스

| 리소스 | Admin | Owner | Member | Guest |
|--------|-------|-------|--------|-------|
| **User (본인)** | CRUD (전체) | R/U (본인) | R/U (본인) | — |
| **User (타인)** | CRUD | R (같은 WS 멤버) | R (같은 WS 멤버) | — |
| **Workspace** | CRUD (전체) | CRUD (소유 WS) | R (소속 WS) | — |
| **WorkspaceMember** | CRUD (전체) | CRD (소유 WS) | R (소속 WS) | — |
| **Meeting** | CRUD (전체) | CRUD (소유 WS) | CRUD (소속 WS, 삭제는 본인 생성건만) | — |
| **Recording** | R (전체) | CR (소유 WS) | CR (소속 WS) | — |
| **Transcript** | R (전체) | RU (소유 WS) | RU (소속 WS) | — |
| **TranscriptSegment** | R (전체) | RU (소유 WS) | RU (소속 WS) | — |
| **Speaker** | R (전체) | RU (소유 WS) | RU (소속 WS) | — |
| **Minutes** | R (전체) | CRUD (소유 WS) | RU (소속 WS) | — |
| **Subscription** | RU (전체) | RU (소유 WS) | R (소속 WS) | — |
| **UsageLog** | R (전체) | R (소유 WS) | R (소속 WS, 요약만) | — |
| **SystemSettings** | RU | — | — | — |

### 9.2 행 단위 소유권 규칙

| 규칙 | 설명 |
|------|------|
| Meeting 삭제 (Member) | 본인이 created_by인 Meeting만 삭제 가능. Owner는 WS 내 모든 Meeting 삭제 가능. |
| Transcript/Minutes 편집 | 소속 WS 멤버 전원 편집 가능 (협업 편집). 동시 편집 충돌은 last-write-wins + 변경 이력 보관. |
| Workspace 삭제 | Owner만 가능. 삭제 시 하위 모든 데이터(Meeting, Recording, Transcript, Minutes) 연쇄 소프트 삭제. |
| 관리자 자기 자신 | Admin도 자기 자신 계정 삭제/정지 불가. |

### 9.3 API 인증·인가 구조

| 구성 요소 | 구현 |
|-----------|------|
| 인증 방식 | JWT (access_token: 1h, refresh_token: 7d/30d) |
| 토큰 저장 | access_token: 메모리, refresh_token: httpOnly secure cookie |
| 토큰 갱신 | /api/auth/refresh (refresh_token → 새 access_token) |
| 권한 확인 | 미들웨어에서 JWT 디코딩 → user_id + workspace_role 확인 |
| WS 스코프 | 모든 워크스페이스 관련 API는 workspace_id 기반 스코핑 (타 WS 데이터 접근 불가) |
| Admin 확인 | User.is_admin 플래그 (별도 역할 테이블 아님, MVP 단순화) |

---

## 10. Error Code Standard

### 10.1 공통 에러코드

| 코드 | HTTP | 분류 | 의미 | 사용자 메시지 | 재시도 | 로그레벨 |
|------|------|------|------|---------------|--------|----------|
| E001 | 401 | AUTH | 인증 실패 | 로그인이 필요합니다 | N | WARN |
| E002 | 403 | AUTH | 권한 없음 | 접근 권한이 없습니다 | N | WARN |
| E003 | 404 | RESOURCE | 리소스 없음 | 요청한 정보를 찾을 수 없습니다 | N | INFO |
| E004 | 400 | VALIDATION | 유효성 실패 | 입력 정보를 확인해주세요 | N | INFO |
| E005 | 409 | VALIDATION | 중복 | 이미 존재하는 정보입니다 | N | INFO |
| E006 | 500 | SERVER | 서버 오류 | 잠시 후 다시 시도해주세요 | Y | ERROR |
| E007 | 429 | RATE_LIMIT | 요청 제한 초과 | 잠시 후 다시 시도해주세요 | Y (대기 후) | WARN |

### 10.2 도메인 에러코드

| 코드 | HTTP | 분류 | 의미 | 사용자 메시지 | 재시도 | 로그레벨 |
|------|------|------|------|---------------|--------|----------|
| E101 | 400 | RECORDING | 녹음 내용 없음 | 녹음 내용이 없습니다. 다시 시도해주세요 | N | INFO |
| E102 | 400 | RECORDING | 파일 형식 미지원 | 지원하지 않는 파일 형식입니다 (mp3, wav, m4a, webm 지원) | N | INFO |
| E103 | 400 | RECORDING | 파일 크기 초과 | 파일 크기가 제한을 초과합니다 | N | INFO |
| E104 | 400 | RECORDING | 동시 녹음 제한 | 동시에 진행할 수 있는 녹음 수를 초과했습니다 | N | INFO |
| E201 | 500 | STT | STT 변환 실패 | 음성 변환에 실패했습니다. 다시 시도해주세요 | Y | ERROR |
| E202 | 500 | DIARIZATION | 화자 분리 실패 | 화자 분리에 실패했습니다. 다시 시도해주세요 | Y | ERROR |
| E203 | 400 | TRANSCRIPT | 트랜스크립트 미완료 | 음성 변환이 아직 완료되지 않았습니다 | N | INFO |
| E301 | 500 | LLM | 회의록 생성 실패 | 회의록 생성에 실패했습니다. 다시 시도해주세요 | Y | ERROR |
| E302 | 429 | LLM | 재생성 횟수 초과 | 재생성 횟수를 초과했습니다 | N | WARN |
| E303 | 400 | MINUTES | 트랜스크립트 비어있음 | 트랜스크립트가 비어있어 회의록을 생성할 수 없습니다 | N | INFO |
| E401 | 403 | SUBSCRIPTION | 플랜 제한 | 현재 플랜에서는 이용할 수 없습니다. 플랜을 업그레이드해주세요 | N | INFO |
| E402 | 400 | SUBSCRIPTION | 이미 동일 플랜 | 이미 해당 플랜을 이용 중입니다 | N | INFO |
| E403 | 402 | SUBSCRIPTION | 결제 실패 | 결제에 실패했습니다. 결제 수단을 확인해주세요 | N | WARN |

### 10.3 에러 응답 공통 포맷

```json
{
  "error": {
    "code": "E004",
    "message": "입력 정보를 확인해주세요",
    "details": [
      { "field": "email", "reason": "이메일 형식이 올바르지 않습니다" }
    ],
    "retry": false,
    "timestamp": "2025-01-15T09:30:00Z",
    "trace_id": "abc-123-def"
  }
}
```

---

## 11. 정책 / 보안

### 11.1 핵심 정책

| 정책 | 내용 |
|------|------|
| **플랜 제한 (Free)** | 월 5시간 녹음, 워크스페이스당 멤버 5명, 회의당 최대 60분, 스토리지 1GB [ASSUMPTION] |
| **플랜 제한 (Pro)** | 월 50시간 녹음, 멤버 무제한, 회의당 최대 180분, 스토리지 50GB [ASSUMPTION] |
| **녹음 파일 보관** | 활성 상태 회의: 무기한 보관 (플랜 스토리지 내). 아카이브 회의: 90일 후 녹음 파일 삭제 (트랜스크립트·회의록 텍스트는 보관) [ASSUMPTION] |
| **계정 탈퇴** | 즉시 소프트 삭제 → 30일 유예기간 (복구 가능) → 30일 후 PII 익명화 + 물리 삭제 |
| **워크스페이스 삭제** | 소프트 삭제 → 30일 유예기간 → 30일 후 하위 모든 데이터 물리 삭제 |
| **외부 API 데이터 전송 동의** | 회원가입 시 이용약관에 "음성 데이터를 OpenAI API로 전송하여 처리함"을 명시. 녹음 시작 시 추가 동의 배너 표시 [법무검토] |
| **LLM 재생성 제한** | 회의당 최대 5회 [ASSUMPTION] |
| **동시 녹음 제한** | 워크스페이스당 3개 [ASSUMPTION] |
| **로그인 실패 잠금** | 5회 연속 실패 → 30초 잠금, IP 기준 분당 10회 제한 |
| **세션 관리** | access_token: 1시간, refresh_token: 7일(기본)/30일(remember_me). 비밀번호 변경 시 전체 세션 무효화 |
| **데이터 내보내기 (GDPR 대비)** | 사용자 요청 시 본인 데이터 일괄 내보내기 제공 [TBD: 구현 시점] |

### 11.2 개인정보 처리

| 항목 | 정책 |
|------|------|
| **수집 PII** | 이름, 이메일, 비밀번호(해시), 프로필 사진, 음성 데이터, IP 주소 |
| **음성 데이터 분류** | 민감 정보 (회의 내용에 개인정보 포함 가능) |
| **저장 암호화** | S3 서버사이드 암호화 (AES-256-SSE), DB 필드 레벨 암호화 (password_hash: bcrypt) |
| **전송 암호화** | TLS 1.2+ 필수 (HTTPS, WSS) |
| **외부 전송** | OpenAI API (Whisper, GPT-4o) — 이용약관에 명시, 데이터 처리 약관(DPA) 체결 필요 [법무검토] |
| **보관 기간** | 활성 계정: 서비스 이용 기간 동안. 탈퇴: 30일 유예 후 삭제. 감사로그: 1년 보관 [법무검토] |
| **삭제 정책** | 소프트 삭제(30일) → PII 익명화(이름→"탈퇴회원", 이메일→해시) → 음성파일 물리삭제 |
| **접근 권한** | 음성 파일: presigned URL (만료 1시간), 직접 URL 접근 차단 |

### 11.3 보안 요구사항

| 위협 | 대응 방안 | 우선순위 |
|------|-----------|----------|
| SQL Injection | ORM 사용 (Prisma/TypeORM), Prepared Statement 강제 | Must |
| XSS | 출력 이스케이프 (React 기본), CSP 헤더 설정, 사용자 입력 sanitize | Must |
| CSRF | SameSite cookie + CSRF 토큰 (상태 변경 API) | Must |
| 인증 우회 | JWT 검증 미들웨어 필수, refresh_token httpOnly cookie | Must |
| 파일 업로드 공격 | 파일 형식 서버사이드 재검증 (magic bytes), 크기 제한, 바이러스 스캔 [TBD] | Must |
| IDOR (타 워크스페이스 데이터 접근) | 모든 API에서 workspace_id 스코핑 + 멤버십 확인 | Must |
| 음성 파일 무단 접근 | S3 presigned URL (만료 1시간), 버킷 퍼블릭 접근 차단, CloudFront signed URL | Must |
| 브루트포스 로그인 | 로그인 실패 잠금 (5회/30초) + IP rate limit | Must |
| WebSocket 인증 | WS 연결 시 JWT 토큰 검증, 주기적 토큰 유효성 확인 | Must |
| API 남용 (대량 STT/LLM 요청) | 워크스페이스 단위 rate limit, 플랜별 월간 사용량 제한 | Must |
| 데이터 유출 | 감사로그 (관리자 조회, 데이터 내보내기 등), 이상 접근 감지 [TBD] | Should |

### 11.4 Idempotency 및 중복 방지

| API | 방식 | 설명 |
|-----|------|------|
| POST /meetings | Idempotency-Key 헤더 | 동일 키로 재요청 시 기존 Meeting 반환 |
| POST /recording/upload | meeting_id 기준 | 1 Meeting = 1 Recording, 기존 존재 시 에러/기존 건 반환 |
| POST /minutes/generate | meeting_id + status 확인 | generating 상태에서 중복 요청 무시 |
| POST /subscription/checkout | Stripe idempotency_key | workspace_id + plan + timestamp 조합 |
| POST /members/invite | email + workspace_id 유니크 | 동일 이메일 재초대 방지 |

### 11.5 Rate Limit 정책

| 대상 | 제한 | 단위 | 초과 시 |
|------|------|------|---------|
| 인증 API (login) | 10회 | IP/분 | 429 E007, 1분 대기 |
| 인증 API (login) | 5회 연속 실패 | 이메일 | 429 E007, 30초 잠금 |
| 일반 API | 100회 | 사용자/분 | 429 E007 |
| 파일 업로드 | 10회 | 워크스페이스/시간 | 429 E007 |
| STT 요청 | 플랜별 월간 상한 | 워크스페이스/월 | 403 E401 |
| LLM 요청 (회의록 생성) | 플랜별 월간 상한 | 워크스페이스/월 | 403 E401 |
| LLM 재생성 | 5회 | 회의 건 | 429 E302 |
| WebSocket 연결 | 3개 | 워크스페이스 | 429 E104 |

---

# PART 6: 마이그레이션 & 로드맵 & NFR

---

## 12. 데이터 마이그레이션 전략

- **기존 시스템**: 없음 (신규 서비스)
- **이관 대상 데이터**: 해당 없음
- **초기 데이터 세팅**:
  - Admin 계정 시드 데이터
  - SystemSettings 기본값
  - Free/Pro 플랜 정의 데이터
  - LLM 프롬프트 템플릿 기본값 (요약, 액션아이템, 결정사항)
  - 데모용 샘플 회의 데이터 (랜딩 페이지 데모)
- **DB 마이그레이션 전략**:
  - 스키마 버전 관리: Prisma Migrate 또는 TypeORM Migration
  - 무중단 배포: backward-compatible migration → 앱 배포 → 정리 migration
  - 롤백 전략: 각 migration에 down script 필수

---

## 13. 로드맵

### Phase 0: 사전 준비 (2주)

- [ ] 기술 스택 확정 및 개발 환경 세팅
- [ ] 프로젝트 저장소 생성, CI/CD 파이프라인 구축
- [ ] DB 스키마 설계 및 초기 마이그레이션
- [ ] 외부 API 계정 세팅 (OpenAI, Stripe, AWS S3)
- [ ] 디자인 시스템 기초 (컴포넌트 라이브러리 선정)
- [ ] 인증/인가 기반 모듈 구현

### Phase 1: MVP Core (6주)

**Sprint 1-2 (2주): 인증 + 워크스페이스 + 기본 구조**
- [ ] 회원가입/로그인 (이메일 + Google OAuth) — F001, F002
- [ ] 워크스페이스 CRUD + 멤버 초대 — F003, F004, F005
- [ ] 대시보드 기본 레이아웃 — 6.4
- [ ] 프로필 설정 — 6.11
- [ ] 워크스페이스 설정 — 6.12

**Sprint 3-4 (2주): 녹음 + STT + 화자 분리**
- [ ] 파일 업로드 (S3 presigned) — F008
- [ ] STT 파이프라인 (Whisper API + 청크 분할) — F009, F010
- [ ] 화자 분리 (Diarization) — F011
- [ ] 트랜스크립트 조회·편집 UI — 6.7, F013
- [ ] 실시간 녹음 (MediaRecorder + 파일 저장) — F006, F007
- [ ] 처리 상태 폴링 + 파이프라인 진행 UI

**Sprint 5-6 (2주): LLM 회의록 + 검색 + 관리자**
- [ ] LLM 회의록 생성 — F014
- [ ] 회의록 편집·확정·재생성 — F015, F016
- [ ] 회의 상세 통합 뷰 — 6.9
- [ ] 회의 목록 + 검색 — 6.10, F017
- [ ] 관리자 대시보드 — 6.14
- [ ] 관리자 사용자/워크스페이스 관리 — 6.15, 6.16
- [ ] 관리자 시스템 설정 — 6.18

### Phase 2: 고도화 (4주)

- [ ] 실시간 스트리밍 STT — F012 (WebSocket 기반)
- [ ] 회의록 내보내기 (PDF, Markdown) — F018
- [ ] 플랜·구독·결제 (Stripe) — F019, 6.13
- [ ] 사용량 대시보드 + 관리자 과금 모니터링 — F020, F023, 6.17
- [ ] 이메일 알림 (회의록 생성 완료, 초대, 결제)
- [ ] 화자 음성 프로필 사전 등록 (화자 분리 정확도 향상)
- [ ] 오디오 재생 ↔ 트랜스크립트 하이라이트 동기화

### Phase 3: 확장 (이후)

- [ ] Zoom/Google Meet/Teams 연동 (봇 또는 녹음 파일 자동 수집)
- [ ] Slack/Notion 연동 (회의록 자동 공유)
- [ ] 모바일 앱 (React Native / Flutter)
- [ ] 다국어 STT + 번역
- [ ] 회의 인사이트 대시보드 (발화 비율, 주제 트렌드)
- [ ] 팀/조직 관리 고도화 (멀티 워크스페이스 권한 체계)
- [ ] SSO (SAML/OIDC) 엔터프라이즈 인증
- [ ] 커스텀 LLM 프롬프트 (사용자별 회의록 형식)
- [ ] 온프레미스 배포 옵션 (엔터프라이즈)

---

## 14. NFR 체크리스트

| 항목 | 적용 범위 | 구현 방향 | 검증 |
|------|-----------|-----------|------|
| **접근성 (WCAG 2.1 AA)** | 전체 UI | 시맨틱 HTML, aria 속성, 키보드 네비게이션, 색상 대비 4.5:1 이상 | Lighthouse 접근성 점수 90+ |
| **국제화 (i18n)** | Phase 2+ | MVP는 한국어 단일. i18n 키 구조만 미리 적용 (하드코딩 문자열 금지) | [TBD: Phase 2에서 en 추가] |
| **성능 (Core Web Vitals)** | 전체 페이지 | LCP < 2.5s, FID < 100ms, CLS < 0.1. 번들 사이즈 최적화 (code splitting, lazy load) | Lighthouse 성능 점수 85+ |
| **대용량 파일 처리** | 녹음 업로드/STT | S3 presigned URL 직접 업로드 (서버 경유 X), 청크 분할, 백그라운드 큐 처리 | 500MB 파일 업로드 + STT 완료 30분 이내 |
| **실시간 처리** | 스트리밍 STT | WebSocket 연결 안정성, 지연 < 3초, 자동 재연결 | 60분 녹음 세션 안정성 테스트 |
| **캐싱** | 목록 조회, 사용량 통계 | Redis 캐시 (목록: 30초, 통계: 5분, 관리자 통계: 1시간) | 캐시 히트율 모니터링 |
| **페이지네이션** | 회의 목록, 관리자 테이블 | 커서 기반 페이지네이션 (대량 데이터 성능), offset 방식은 관리자 테이블만 | 10,000건 이상에서 응답 < 500ms |
| **알림 (Email)** | 가입환영, 초대, 회의록 완료, 결제 | 이메일 발송 서비스 (SendGrid/AWS SES), 비동기 큐 처리 | 발송 성공률 99%+ |
| **알림 (In-app)** | 회의록 생성 완료, STT 완료 | SSE 또는 폴링 기반 인앱 알림, 알림 센터 UI | 실시간 알림 지연 < 5초 |
| **감사로그 (Audit)** | 로그인, 데이터 변경, 관리자 조작, 결제 | 별도 audit_log 테이블, 변경 전/후 값 기록, 삭제 불가 (append-only) | 보관 기간: 1년 [법무검토] |
| **데이터 보존/삭제 정책** | 전체 | 소프트 삭제 → 30일 유예 → PII 익명화 + 물리 삭제. 음성 파일: 아카이브 90일 후 삭제 | 삭제 스케줄러 일 1회 실행, 삭제 로그 기록 |
| **에러 모니터링** | 전체 | Sentry 또는 동등 APM. 미처리 에러 알림 (Slack/이메일) | P1 에러 알림 < 1분 |
| **백업** | DB, S3 | DB: 일 1회 자동 백업 (7일 보관). S3: 버전 관리 활성화 | 복구 테스트 월 1회 |
| **가용성 목표** | 전체 서비스 | 99.5% (월간 약 3.6시간 다운타임 허용) [ASSUMPTION: MVP 기준] | 업타임 모니터링 (UptimeRobot 등) |

---

# PART 7: Gap Register

---

## 15. Gap Register

| ID | Gap | 영향도(H/M/L) | 질문(결정 필요) | 옵션/가정 | 결정 필요자 |
|----|-----|---------------|-----------------|-----------|-------------|
| G001 | 실시간 STT 구현 방식 미확정 | H | Whisper Realtime API 사용 vs 자체 WebSocket + 로컬 Whisper 모델? | [OPTION A] OpenAI Realtime API (비용 높음, 구현 간단) / [OPTION B] 자체 서버 + faster-whisper (비용 낮음, 인프라 필요) | 개발 / PM |
| G002 | 화자 분리 모델 선택 | H | pyannote-audio 자체 호스팅 vs 클라우드 API(AssemblyAI 등)? | [OPTION A] pyannote 자체 호스팅 (GPU 서버 필요, 비용 통제) / [OPTION B] AssemblyAI API (간편, 종속성) | 개발 / PM |
| G003 | 녹음 파일 보관 기간 | M | 활성 회의 무기한 + 아카이브 90일 정책이 적절한지? | [ASSUMPTION] 아카이브 90일 후 음성 파일 삭제, 텍스트 유지. 플랜별 차등 가능. | PM / 사업 |
| G004 | 음성 데이터 외부 API 전송 동의 | H | 음성 데이터를 OpenAI로 전송하는 것에 대한 법적 동의 절차? | [ASSUMPTION] 이용약관에 명시 + 녹음 시작 시 배너 동의. GDPR/개인정보보호법 검토 필요. | 법무 |
| G005 | 과금 모델 | M | 녹음 시간 기준 vs 회의 건수 기준 vs 좌석 수 기준? | [ASSUMPTION] 녹음 시간 기준 (Free: 5h/월, Pro: 50h/월) + 좌석 무제한(Pro). | 사업 / PM |
| G006 | LLM 프롬프트 커스터마이징 | M | 사용자가 회의록 형식/항목을 직접 설정할 수 있는지? | [ASSUMPTION] MVP에서는 관리자만 시스템 설정에서 변경 가능. 사용자별 커스터마이징은 Phase 3. | PM |
| G007 | 동시 편집 충돌 처리 | M | 여러 멤버가 트랜스크립트/회의록을 동시 편집할 때 충돌 해소 방식? | [ASSUMPTION] Last-write-wins + 변경 이력 보관. 실시간 공동 편집(OT/CRDT)은 Phase 3. | 개발 / PM |
| G008 | 구독 결제 시스템 | M | Stripe vs Toss Payments vs 기타? | [ASSUMPTION] Stripe (글로벌 지원, 한국 결제 가능). 국내 전용 시 Toss Payments로 변경. | 사업 / 개발 |
| G009 | 음성 파일 바이러스 스캔 | L | 업로드 파일 악성코드 스캔 필요 여부? | [OPTION A] AWS Lambda + ClamAV 스캔 / [OPTION B] 미적용 (오디오 파일 위험 낮음) | 개발 / 보안 |
| G010 | Free 플랜 멤버 수 제한 | M | Free 워크스페이스 멤버 상한? | [ASSUMPTION] 5명. 변경 시 플랜 비교 UI + 초대 로직 수정 필요. | 사업 / PM |
| G011 | 화자 음성 프로필 사전 등록 | L | 화자 목소리를 미리 등록해 분리 정확도를 높이는 기능 포함 여부? | [ASSUMPTION] MVP에서는 미포함. Phase 2에서 선택적 도입. | PM / 개발 |
| G012 | 트랜스크립트 원본 복원 기능 | L | 편집된 트랜스크립트를 원본(STT 결과)으로 복원하는 기능 필요? | [ASSUMPTION] MVP에서는 미포함. 편집 이력은 감사로그로만 보관. | PM |
| G013 | OpenAI API 장애 시 폴백 | H | Whisper/GPT API 장애 시 대체 처리? | [OPTION A] 큐에 적재 후 복구 시 재처리 (지연 허용) / [OPTION B] 대체 모델(Deepgram, Claude 등) 자동 전환 | 개발 / PM |
| G014 | 데이터 내보내기 (GDPR) | M | 사용자 본인 데이터 일괄 내보내기 기능 시점? | [ASSUMPTION] MVP에서는 미구현. 법적 요청 시 관리자 수동 대응. Phase 2에서 자동화. | 법무 / PM |
| G015 | 긴 회의 토큰 초과 대응 | H | 2시간 이상 회의 시 LLM 컨텍스트 윈도우 초과 처리 방식? | [ASSUMPTION] 2단계 요약: 구간별 요약(10분 단위) → 전체 통합 요약. 정확도 검증 필요. | 개발 / PM |
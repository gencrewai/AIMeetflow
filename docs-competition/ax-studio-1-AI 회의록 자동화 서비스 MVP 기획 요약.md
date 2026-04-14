# AI 회의록 자동화 서비스 MVP 기획 요약

---

## 0. 문서 전제

- **Assumptions**
  - [ASSUMPTION] B2B SaaS 모델 (워크스페이스/팀 단위 사용)
  - [ASSUMPTION] 음성 입력은 브라우저 마이크 녹음 + 파일 업로드 두 경로 지원
  - [ASSUMPTION] STT는 OpenAI Whisper API, 화자 분리는 별도 Diarization 모델(pyannote 등) 조합
  - [ASSUMPTION] LLM 정리는 OpenAI GPT-4o 계열 API 사용
  - [ASSUMPTION] 실시간 스트리밍 STT + 녹음 후 배치 처리 모두 지원
  - [ASSUMPTION] 프리 플랜 + 유료 구독(Pro) 2단계 플랜 구조
- **Constraints**
  - Whisper API 파일 크기 제한 (25MB/요청) → 청크 분할 처리 필요
  - 실시간 스트리밍은 Whisper 공식 API가 미지원 → WebSocket + 로컬 Whisper 또는 Realtime API 활용 [TBD]
  - 화자 분리 정확도는 음질·참석 인원수에 의존 → 수동 보정 UI 필수
- **Out-of-scope**
  - 화상회의 자체 기능 (Zoom/Teams 등 외부 연동은 Phase 2)
  - 모바일 네이티브 앱 (MVP에서는 반응형 웹)
  - 다국어 동시 통역 / 실시간 번역
- **Open Questions**
  - 실시간 스트리밍 STT 구현 방식 확정 필요 (Whisper Realtime API vs 자체 WebSocket + 로컬 모델)
  - 녹음 파일 저장소 정책 (보관 기간, 암호화 수준)
  - LLM 프롬프트 커스터마이징 허용 범위

---

## 1. 서비스 개요

- **컨셉**: 회의 음성을 녹음·업로드하면 AI가 실시간/배치로 텍스트를 변환하고, 화자별 대화를 분리한 뒤, LLM이 회의록(요약·액션아이템·결정사항)을 자동 생성하는 서비스
- **해결 문제**: 회의 후 수동 회의록 작성에 소요되는 시간(평균 30~60분)과 누락·왜곡 문제
- **핵심 가치**
  1. 녹음 → 텍스트 → 회의록까지 원스톱 자동화
  2. 화자 분리로 "누가 무슨 말을 했는지" 추적 가능
  3. LLM 기반 요약·액션아이템·결정사항 자동 추출
  4. 팀 단위 회의록 아카이브·검색
- **Target Platform**: Responsive Web (Desktop 우선)

---

## 2. 사용자 역할

| 역할 | 설명 | 핵심 시나리오 |
|------|------|---------------|
| Guest | 미가입 방문자 | 랜딩 페이지 확인, 데모 체험, 회원가입 |
| Member | 워크스페이스 일반 멤버 | 회의 녹음/업로드, 트랜스크립트 확인, 회의록 열람·편집, 검색 |
| Owner | 워크스페이스 소유자 | 멤버 초대/관리, 플랜 관리, 사용량 모니터링, 전체 회의록 관리 |
| Admin | 시스템 관리자 | 전체 워크스페이스 관리, 사용자 관리, 사용량·과금 모니터링, 시스템 설정 |

---

## 3. 핵심 기능 목록

| 기능ID | 기능명 | 설명 | 우선순위 |
|--------|--------|------|----------|
| F001 | 회원가입/로그인 | 이메일 + OAuth(Google/Slack) 인증 | Must |
| F002 | 워크스페이스 생성·관리 | 팀 단위 워크스페이스 CRUD, 멤버 초대 | Must |
| F003 | 실시간 녹음 | 브라우저 마이크로 회의 음성 실시간 녹음 | Must |
| F004 | 파일 업로드 | 기존 녹음 파일(mp3, wav, m4a, webm) 업로드 | Must |
| F005 | STT 변환 (Whisper) | 음성 → 텍스트 변환, 청크 분할 처리 | Must |
| F006 | 화자 분리 (Diarization) | 음성 구간별 화자 식별·라벨링 | Must |
| F007 | 실시간 스트리밍 STT | 녹음 중 실시간 텍스트 표시 (스트리밍) | Must |
| F008 | 트랜스크립트 편집 | 변환된 텍스트·화자 라벨 수동 보정 | Must |
| F009 | LLM 회의록 생성 | 트랜스크립트 기반 요약·액션아이템·결정사항 자동 생성 | Must |
| F010 | 회의록 편집·확정 | AI 생성 회의록 수동 편집, 최종 확정 | Must |
| F011 | 회의 검색 | 키워드·날짜·참석자별 회의록 검색 | Must |
| F012 | 회의록 내보내기 | PDF, Markdown, Notion/Slack 공유 | Should |
| F013 | 플랜·구독 관리 | Free/Pro 플랜 전환, 결제 | Should |
| F014 | 사용량 대시보드 | 녹음 시간, API 호출량, 저장 용량 모니터링 | Should |
| F015 | 관리자 시스템 관리 | 전체 워크스페이스·사용자·과금 관리 | Must |

---

## 4. 페이지 목록 (전체)

| 페이지명 | 경로 | 설명 | 대상 사용자 |
|----------|------|------|-------------|
| 랜딩 페이지 | / | 서비스 소개, 데모, CTA | Guest |
| 회원가입 | /signup | 이메일/OAuth 가입 | Guest |
| 로그인 | /login | 이메일/OAuth 로그인 | Guest |
| 대시보드 | /dashboard | 최근 회의 목록, 사용량 요약 | Member, Owner |
| 새 회의 | /meetings/new | 실시간 녹음 또는 파일 업로드 | Member, Owner |
| 녹음 중 (실시간) | /meetings/:id/recording | 실시간 녹음 + 스트리밍 STT 표시 | Member, Owner |
| 트랜스크립트 | /meetings/:id/transcript | 화자별 텍스트 확인·편집 | Member, Owner |
| 회의록 | /meetings/:id/minutes | AI 생성 회의록 확인·편집·확정 | Member, Owner |
| 회의 상세 | /meetings/:id | 회의 메타정보, 녹음 재생, 트랜스크립트, 회의록 통합 뷰 | Member, Owner |
| 회의 목록 | /meetings | 전체 회의 검색·필터·목록 | Member, Owner |
| 워크스페이스 설정 | /settings/workspace | 워크스페이스 정보, 멤버 관리 | Owner |
| 플랜·결제 | /settings/billing | 구독 플랜 관리, 결제 내역 | Owner |
| 프로필 설정 | /settings/profile | 개인 정보, 알림 설정 | Member, Owner |
| **관리자 대시보드** | /admin | 전체 시스템 현황, KPI 모니터링 | Admin |
| **관리자 워크스페이스 관리** | /admin/workspaces | 워크스페이스 목록·상태 관리 | Admin |
| **관리자 사용자 관리** | /admin/users | 사용자 목록·상태·역할 관리 | Admin |
| **관리자 사용량·과금** | /admin/usage | 전체 사용량, 과금 현황, API 비용 | Admin |
| **관리자 시스템 설정** | /admin/settings | LLM 프롬프트 템플릿, 모델 설정, 기능 플래그 | Admin |

---

## 5. 핵심 엔티티

| 엔티티명 | 상태필드 | 설명 |
|----------|----------|------|
| User | active, suspended, deleted | 사용자 계정 |
| Workspace | active, suspended, deleted | 팀 워크스페이스 |
| WorkspaceMember | active, removed | 워크스페이스-사용자 매핑 |
| Meeting | created, recording, processing, transcribed, summarized, confirmed, archived | 회의 단위 |
| Recording | uploading, uploaded, processing, completed, failed | 음성 녹음 파일 |
| Transcript | pending, processing, completed, edited, failed | STT 변환 결과 (화자별 세그먼트) |
| TranscriptSegment | — | 트랜스크립트 내 개별 화자 발화 구간 |
| Minutes | pending, generating, generated, edited, confirmed | LLM 생성 회의록 |
| Subscription | trial, active, past_due, canceled | 구독 상태 |

---

## 6. MVP 범위

- ✅ **Must Have**
  - 회원가입/로그인 (이메일 + Google OAuth)
  - 워크스페이스 생성, 멤버 초대
  - 브라우저 실시간 녹음 + 파일 업로드
  - Whisper STT 변환 (배치)
  - 실시간 스트리밍 STT (녹음 중 텍스트 표시)
  - 화자 분리 (Diarization)
  - 트랜스크립트 화자 라벨·텍스트 수동 편집
  - LLM 회의록 자동 생성 (요약, 액션아이템, 결정사항)
  - 회의록 편집·확정
  - 회의 목록·검색
  - 관리자 대시보드·사용자 관리
- ⚡ **Nice to Have**
  - PDF/Markdown 내보내기
  - Notion/Slack 연동 공유
  - 구독 결제 (Free/Pro)
  - 사용량 대시보드
  - 화자 음성 프로필 사전 등록 (정확도 향상)
- ❌ **Out of Scope**
  - 화상회의 기능 자체 구현
  - Zoom/Teams/Google Meet 실시간 연동
  - 모바일 네이티브 앱
  - 다국어 동시 번역
  - 오프라인 모드

---

## 7. 검토 필요 사항

| ID | 항목 | 질문 | 결정 필요자 |
|----|------|------|-------------|
| G001 | 실시간 STT 구현 방식 | Whisper Realtime API vs 자체 WebSocket + 로컬 Whisper 모델? | 개발 |
| G002 | 화자 분리 모델 | pyannote-audio vs 클라우드 API(AssemblyAI 등) vs 자체 모델? | 개발 |
| G003 | 녹음 파일 보관 정책 | 보관 기간 무제한 vs 90일 vs 플랜별 차등? | PM / 사업 |
| G004 | 개인정보 처리 | 음성 데이터 PII 처리, 외부 API 전송 동의 프로세스? | 법무 |
| G005 | LLM 프롬프트 커스터마이징 | 사용자가 회의록 형식/항목을 직접 설정 가능 여부? | PM |
| G006 | 과금 모델 | 녹음 시간 기준 vs 회의 건수 기준 vs 좌석 수 기준? | 사업 |
| G007 | 음성 데이터 암호화 | 저장 시 암호화(AES-256) + 전송 시 TLS만으로 충분한지? | 개발 / 법무 |
| G008 | 구독 결제 시스템 | Stripe vs Toss Payments vs 기타? | 사업 / 개발 |

---

## 📑 상세 기획 문서 생성 시 포함 항목

| 섹션 | 상세 수준 | 포함 항목 |
|------|----------|----------|
| 전체 페이지 상세 | 화면정의서 | UI Field Spec, Interaction, API Mapping (관리자 페이지 포함) |
| 전체 FUNC 명세 | 기능명세서 | Input/Output, 처리로직, 예외케이스 |
| State Machine | 상태머신 | Meeting, Recording, Transcript, Minutes 상태 전이표·불변 조건 |
| 권한 매트릭스 | CRUD | 리소스 × 역할 (Guest/Member/Owner/Admin) |
| Error Code | 에러코드 체계 | 코드, 의미, 메시지, 재시도 |
| 정책/보안 | 법적/보안 | 음성 데이터 PII 처리, OWASP 대응, 외부 API 동의 |
| 마이그레이션 | 데이터 이관 | 기존 데이터 처리 전략 |
| 로드맵 | Phase별 | MVP → 외부 연동 → 고도화 |
| NFR | 비기능 | 접근성, 성능(대용량 파일), 알림, 감사로그 |
| Gap Register | 미결사항 | 전체 검토 필요 항목·결정 필요자 |
# AI 회의 녹음·전사·화자분리·회의록 자동 정리 서비스

## 1. 서비스 개요

- **컨셉**: 회의 음성을 실시간 녹음하거나 파일로 업로드하면, 음성 전사·화자 분리·회의 요약·액션아이템 추출을 자동 수행하는 AI 회의 기록 서비스
- **해결 문제**
  - 회의 중 메모 부담으로 인해 논의 집중도가 떨어진다.
  - 회의 후 회의록 정리에 시간이 많이 든다.
  - 누가 어떤 결정을 했는지 발언자 기준 추적이 어렵다.
  - 회의 결과가 업무 실행으로 연결되지 않고 누락된다.
- **핵심 가치**
  - 기록 자동화
  - 화자 단위 맥락 보존
  - 회의록 표준화
  - 검색 가능한 지식 자산화
- **Target Platform**: Responsive (반응형)
- **성공 지표(KPI)**: [TBD]

## 2. 사용자 / 역할 정의

| 역할 | 설명 | 주요 니즈 | 핵심 시나리오 |
|------|------|----------|--------------|
| Guest | 로그인 전 방문자 | 서비스 이해, 가입 여부 판단 | 홈 방문 → 기능 확인 → 회원가입/로그인 |
| User | 회의를 생성·녹음·업로드·수정·공유하는 사용자 | 빠른 기록, 정확한 전사, 쉬운 공유 | 회의 생성 → 녹음/업로드 → 전사 확인 → 요약 생성 → 공유 |
| Admin | 사용자/데이터/처리작업/정책을 관리하는 운영 관리자 | 장애 대응, 정책 집행, 데이터 통제 | 관리자 대시보드 → 작업 실패 확인 → 재처리/제재/삭제 처리 |

## 3. 핵심 기능 구조 (Feature Tree)

| 기능ID | 상위기능 | 기능명 | 입력 | 출력 | 우선순위 | 사용 페이지 |
|--------|----------|--------|------|------|----------|-------------|
| F001 | 인증 | 회원가입 | 이메일, 비밀번호, 이름 | 계정 생성 결과 | Must | /signup |
| F002 | 인증 | 로그인 | 이메일, 비밀번호 | 세션/토큰 | Must | /login |
| F003 | 회의관리 | 회의 생성 | 제목, 일시, 언어, 참여자 | Meeting 생성 | Must | /meetings/new |
| F004 | 회의관리 | 회의 목록 조회 | 필터, 정렬, 페이지 | Meeting 목록 | Must | /meetings |
| F005 | 녹음 | 브라우저 녹음 시작 | Meeting ID, 입력장치 | Recording Session 시작 | Must | /meetings/:id/live |
| F006 | 녹음 | 브라우저 녹음 종료 | Recording Session ID | 업로드/처리 시작 | Must | /meetings/:id/live |
| F007 | 업로드 | 음성 파일 업로드 | 파일, Meeting ID | AudioAsset 생성 | Must | /meetings/upload |
| F008 | 전사 | 스트리밍 전사 처리 | 오디오 청크, 세션 정보 | 부분 전사 텍스트 | Must | /meetings/:id/live |
| F009 | 전사 | 배치 전사 처리 | AudioAsset ID | 전체 전사문 | Must | /meetings/:id, /meetings/upload |
| F010 | 화자분리 | 화자 식별/매핑 | 오디오 구간, 전사 구간 | Speaker/Segment 매핑 | Must | /meetings/:id/live, /meetings/:id/transcript |
| F011 | 전사관리 | 전사문 편집 | 문장, 화자명, 타임스탬프 | 수정된 전사문 | Must | /meetings/:id/transcript |
| F012 | 요약 | AI 회의록 생성 | Meeting ID, 전사문 버전 | SummaryDocument | Must | /meetings/:id |
| F013 | 요약 | 액션아이템 추출 | SummaryDocument/Transcript | ActionItem 목록 | Must | /meetings/:id |
| F014 | 공유 | 공유 권한 설정 | 공개 범위, 대상, 만료 | SharePermission | Must | /meetings/:id/share |
| F015 | 검색 | 회의/발화 검색 | 키워드, 기간, 화자 | 검색 결과 | Must | /search, /meetings |
| F016 | 알림 | 처리 완료 알림 | 이벤트 종류, 대상 | 알림 발송 결과 | Nice | 시스템 전역 |
| F017 | 사용자설정 | 개인 설정 수정 | 이름, 알림, 기본 언어 | 설정 저장 결과 | Must | /settings |
| F018 | 관리자 | 사용자 관리 | 사용자 필터, 상태 변경 요청 | 사용자 상태 반영 | Must | /admin/users |
| F019 | 관리자 | 작업 모니터링/재처리 | Job ID, 재시도 요청 | Job 상태 변경 | Must | /admin/jobs |
| F020 | 관리자 | 회의 데이터 관리 | Meeting ID, 삭제/복구 요청 | 데이터 상태 변경 | Must | /admin/meetings |
| F021 | 관리자 | 정책 관리 | 보관/삭제/공유 정책 값 | 정책 저장 결과 | Must | /admin/policies |
| F022 | 감사 | 감사로그 조회 | 기간, 행위 유형, 주체 | AuditLog 목록 | Must | /admin/audit |

## 4. Data Model & ERD

### 4.1 핵심 엔티티 목록

| 엔티티명 | 주요 필드 | 상태필드 | 관계 |
|----------|-----------|----------|------|
| User | id, email, password_hash, name, role, last_login_at | active, suspended, deleted | 1:N Meeting(owner), 1:N AuditLog |
| Meeting | id, owner_id, title, scheduled_at, language, source_type, transcript_version | draft, recording, uploaded, processing, completed, failed, archived, deleted | N:1 User, 1:N AudioAsset, 1:N TranscriptSegment, 1:1 SummaryDocument, 1:N ActionItem, 1:N SharePermission |
| MeetingParticipant | id, meeting_id, user_id, display_name, participant_type | invited, joined, removed | N:1 Meeting |
| AudioAsset | id, meeting_id, storage_key, duration_sec, mime_type, source_channel | pending, uploading, uploaded, processing, ready, failed, deleted | N:1 Meeting, 1:N ProcessingJob |
| TranscriptSegment | id, meeting_id, speaker_id, start_ms, end_ms, text, confidence, version_no, edited_by | draft, generated, edited, confirmed | N:1 Meeting, N:1 Speaker |
| Speaker | id, meeting_id, detected_label, display_name, color_token | detected, mapped, renamed, merged | N:1 Meeting, 1:N TranscriptSegment |
| SummaryDocument | id, meeting_id, summary_text, decisions_text, risks_text, generated_at, source_version | pending, generating, completed, failed, outdated | 1:1 Meeting |
| ActionItem | id, meeting_id, assignee_name, description, due_date, source_segment_id | open, confirmed, done, dropped | N:1 Meeting |
| SharePermission | id, meeting_id, share_type, target_user_id, token, expires_at | active, revoked, expired | N:1 Meeting |
| ProcessingJob | id, meeting_id, audio_asset_id, job_type, attempt_count, started_at, finished_at, error_category | queued, running, succeeded, failed, canceled | N:1 Meeting, N:1 AudioAsset |
| Notification | id, user_id, channel, template_code, payload_ref | queued, sent, failed, read | N:1 User |
| AuditLog | id, actor_user_id, action_type, resource_type, resource_id, metadata, created_at | recorded | N:1 User |

### 4.2 관계 구조
- User 1:N Meeting
- Meeting 1:N MeetingParticipant
- Meeting 1:N AudioAsset
- Meeting 1:N TranscriptSegment
- Meeting 1:N Speaker
- Meeting 1:1 SummaryDocument
- Meeting 1:N ActionItem
- Meeting 1:N SharePermission
- Meeting 1:N ProcessingJob
- User 1:N Notification
- User 1:N AuditLog
- Speaker 1:N TranscriptSegment
- AudioAsset 1:N ProcessingJob

## 5. IA (정보 구조)

```text
📁 AI 회의록 서비스
├── 📁 공개 영역 (Guest+)
│   ├── 홈 (/)
│   ├── 로그인 (/login)
│   └── 회원가입 (/signup)
├── 📁 사용자 영역 (User+)
│   ├── 내 회의 목록 (/meetings)
│   ├── 회의 생성 (/meetings/new)
│   ├── 음성 업로드 (/meetings/upload)
│   ├── 실시간 회의 진행 (/meetings/:id/live)
│   ├── 회의 상세 (/meetings/:id)
│   ├── 전사 편집 (/meetings/:id/transcript)
│   ├── 공유 설정 (/meetings/:id/share)
│   ├── 검색 (/search)
│   └── 설정 (/settings)
└── 📁 관리자 영역 (Admin)
    ├── 관리자 대시보드 (/admin)
    ├── 사용자 관리 (/admin/users)
    ├── 회의 데이터 관리 (/admin/meetings)
    ├── 처리 작업 관리 (/admin/jobs)
    ├── 정책/보관 관리 (/admin/policies)
    └── 감사로그 조회 (/admin/audit)
```

## 6. 페이지 상세

### 6.1 홈 (/)

- 목적: 서비스 소개 및 인증 진입
- 대상 사용자: Guest
- 호출 기능: F001, F002

#### 6.1.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 히어로 타이틀 | Text | string | Y | 서비스 소개 문구 | 1~100자 | 정적 콘텐츠 |
| 핵심 기능 카드 | Card List | array | Y | 기능 목록 | 1개 이상 | 정적/운영 관리 가능 |
| 시작하기 버튼 | Button | action | Y | 로그인 이동 | 클릭 가능 | /login 이동 |
| 회원가입 버튼 | Button | action | Y | 회원가입 이동 | 클릭 가능 | /signup 이동 |
| 소개 영상/이미지 | Media | string | N | 없음 | URL 형식 | [TBD] |
| FAQ 섹션 | Accordion | array | N | 없음 | 항목별 제목/본문 필요 | [ASSUMPTION] |

#### 6.1.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 시작하기 클릭 | 없음 | 로그인 페이지 이동 | /login 진입 | 페이지 로드 실패 | SERVER_001 |
| 회원가입 클릭 | 없음 | 회원가입 페이지 이동 | /signup 진입 | 페이지 로드 실패 | SERVER_001 |

#### 6.1.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/public/content/home | GET | 없음 | 홈 콘텐츠 | Public | SERVER_001 |

### 6.2 로그인 (/login)

- 목적: 사용자 인증
- 대상 사용자: Guest
- 호출 기능: F002

#### 6.2.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 이메일 | Input | string | Y | 없음 | 이메일 형식 | |
| 비밀번호 | Password Input | string | Y | 없음 | 최소 길이 [백엔드정의] | |
| 로그인 버튼 | Button | action | Y | 비활성 | 필수값 입력 시 활성화 | |
| 비밀번호 표시 토글 | Toggle | boolean | N | false | 없음 | |
| 오류 메시지 영역 | Alert | string | N | 없음 | 서버 메시지 매핑 | |
| 회원가입 링크 | Link | action | N | 없음 | 클릭 가능 | /signup 이동 |

#### 6.2.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 로그인 버튼 클릭 | 이메일/비밀번호 입력 완료 | 버튼 로딩, 오류 초기화 | /meetings 이동 | 오류 메시지 표시 | AUTH_001, AUTH_002, VALIDATION_001 |
| 엔터 입력 | 입력 완료 | 동일 | 동일 | 동일 | 동일 |

#### 6.2.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/auth/login | POST | email, password | access_token, refresh_token, user | Public | AUTH_001, AUTH_002, RATE_LIMIT_001, SERVER_001 |

### 6.3 회원가입 (/signup)

- 목적: 신규 계정 생성
- 대상 사용자: Guest
- 호출 기능: F001

#### 6.3.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 이름 | Input | string | Y | 없음 | 1~50자 | |
| 이메일 | Input | string | Y | 없음 | 이메일 형식 | |
| 비밀번호 | Password Input | string | Y | 없음 | 정책 [백엔드정의] | |
| 비밀번호 확인 | Password Input | string | Y | 없음 | 비밀번호와 일치 | |
| 약관 동의 | Checkbox | boolean | Y | false | true 필요 | 약관 상세 [TBD] |
| 가입 버튼 | Button | action | Y | 비활성 | 필수값 충족 시 활성화 | |

#### 6.3.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 가입 버튼 클릭 | 필수값 모두 충족 | 로딩, 오류 표시 | 가입 완료 및 로그인/온보딩 이동 | 입력 오류/중복 오류 표시 | VALIDATION_001, DUPLICATE_001 |

#### 6.3.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/auth/signup | POST | name, email, password, terms_agreed | user_id, signup_status | Public | VALIDATION_001, DUPLICATE_001, SERVER_001 |

### 6.4 내 회의 목록 (/meetings)

- 목적: 사용자의 회의 목록 조회 및 진입
- 대상 사용자: User
- 호출 기능: F004, F015

#### 6.4.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 검색어 | Search Input | string | N | 없음 | 0~100자 | 제목/내용 검색 |
| 상태 필터 | Select | string | N | all | 정의된 상태값만 | |
| 기간 필터 | Date Range | object | N | 최근 30일 [ASSUMPTION] | 시작<=종료 | |
| 회의 목록 테이블 | Table | array | Y | 빈 목록 | 페이지네이션 | |
| 새 회의 버튼 | Button | action | Y | 활성 | 클릭 가능 | /meetings/new |
| 업로드 버튼 | Button | action | Y | 활성 | 클릭 가능 | /meetings/upload |

#### 6.4.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 진입 | 로그인 상태 | 스켈레톤 표시 | 목록 렌더링 | 오류 상태 표시 | AUTH_001, SERVER_001 |
| 필터 변경 | 없음 | 목록 재조회 | 결과 갱신 | 오류 토스트 | SERVER_001 |
| 행 클릭 | 해당 회의 접근 권한 | 상세 페이지 이동 | /meetings/:id 이동 | 권한 오류 | AUTHZ_001 |

#### 6.4.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings | GET | q, status, start_date, end_date, page, size | items, page_info | User | AUTH_001, SERVER_001 |

### 6.5 회의 생성 (/meetings/new)

- 목적: 회의 메타정보 등록
- 대상 사용자: User
- 호출 기능: F003

#### 6.5.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 회의 제목 | Input | string | Y | 없음 | 1~120자 | |
| 회의 일시 | Datetime Picker | string | N | 없음 | 유효한 일시 | |
| 언어 | Select | string | Y | ko [ASSUMPTION] | 지원 언어 목록 | |
| 참여자 메모 | Textarea | string | N | 없음 | 0~500자 | 이메일 초대 아님 |
| 입력 방식 | Radio | string | Y | live | live/upload 중 선택 | |
| 생성 버튼 | Button | action | Y | 비활성 | 필수값 충족 시 활성화 | |

#### 6.5.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 생성 버튼 클릭 | 필수값 충족 | 로딩 | Meeting 생성 및 다음 페이지 이동 | 오류 메시지 표시 | VALIDATION_001, SERVER_001 |

#### 6.5.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings | POST | title, scheduled_at, language, participant_note, source_type | meeting_id, status | User | VALIDATION_001, SERVER_001 |

### 6.6 음성 업로드 (/meetings/upload)

- 목적: 기존 음성 파일 업로드 및 배치 전사 요청
- 대상 사용자: User
- 호출 기능: F007, F009

#### 6.6.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 연결 회의 선택 | Select | string | N | 없음 | 존재하는 Meeting ID | 신규 생성 가능 |
| 음성 파일 | File Input | file | Y | 없음 | 확장자/크기 [백엔드정의] | |
| 언어 설정 | Select | string | Y | ko [ASSUMPTION] | 지원 언어 목록 | |
| 화자 수 힌트 | Number Input | integer | N | 없음 | 1 이상 | [ASSUMPTION] |
| 업로드 진행률 | Progress | number | N | 0 | 0~100 | |
| 업로드 버튼 | Button | action | Y | 비활성 | 파일 선택 시 활성화 | |

#### 6.6.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 파일 선택 | 지원 형식 | 파일 정보 표시 | 업로드 가능 상태 | 파일 오류 메시지 | VALIDATION_002 |
| 업로드 버튼 클릭 | 파일 선택 완료 | 진행률 표시 | 처리 대기 상태 진입 | 업로드 실패 표시 | FILE_001, SERVER_001 |
| 업로드 완료 | 서버 저장 성공 | 처리중 배지 표시 | 상세 페이지 또는 상태 페이지 이동 | 후처리 실패 | DEPENDENCY_001 |

#### 6.6.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/audio/upload-url | POST | file_name, mime_type, size, meeting_id | upload_url, audio_asset_id | User | VALIDATION_002, SERVER_001 |
| /api/audio/complete | POST | audio_asset_id, language, speaker_hint | job_id, status | User | VALIDATION_001, DEPENDENCY_001 |

### 6.7 실시간 회의 진행 (/meetings/:id/live)

- 목적: 브라우저 녹음, 스트리밍 전사, 실시간 화자 분리 확인
- 대상 사용자: User
- 호출 기능: F005, F006, F008, F010

#### 6.7.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 회의 제목 영역 | Text | string | Y | 회의 제목 | 읽기전용 | |
| 마이크 선택 | Select | string | Y | 기본 장치 | 사용 가능한 장치 | 브라우저 권한 필요 |
| 녹음 시작/종료 버튼 | Button | action | Y | 시작 가능 | 상태별 활성 제어 | |
| 실시간 전사 패널 | Transcript Stream | array | Y | 빈 상태 | 시간순 정렬 | |
| 화자 라벨 패널 | Tag List | array | N | 자동 감지값 | 중복 라벨 허용 안함 | |
| 상태 배지 | Badge | string | Y | idle | idle/recording/processing | |

#### 6.7.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 진입 | 회의 접근 권한 | 장치 목록 조회 | 녹음 준비 상태 | 권한/장치 오류 | AUTHZ_001, DEVICE_001 |
| 녹음 시작 클릭 | 마이크 권한 허용 | 상태 recording, 파형/전사 시작 | 스트리밍 세션 시작 | 권한 거부/세션 실패 | DEVICE_001, DEPENDENCY_001 |
| 오디오 청크 전송 | recording 상태 | 전사 패널 갱신 | 부분 전사 반영 | 네트워크 재시도/실패 표시 | NETWORK_001, DEPENDENCY_001 |
| 녹음 종료 클릭 | recording 상태 | 상태 processing | 후처리 시작 | 종료 실패 | SERVER_001 |
| 화자명 수정 | 감지된 화자 존재 | 라벨 즉시 반영 | 세그먼트 매핑 업데이트 | 저장 실패 | SERVER_001 |

#### 6.7.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/{id}/recordings/start | POST | device_meta | recording_session_id, status | User | AUTHZ_001, DEVICE_001 |
| /api/meetings/{id}/stream/transcript | POST | session_id, chunk_seq, audio_chunk, idempotency_key | partial_segments | User | RATE_LIMIT_001, DEPENDENCY_001 |
| /api/meetings/{id}/recordings/stop | POST | recording_session_id | audio_asset_id, job_id | User | SERVER_001 |
| /api/meetings/{id}/speakers/{speaker_id} | PATCH | display_name | speaker | User | VALIDATION_001, SERVER_001 |

### 6.8 회의 상세 (/meetings/:id)

- 목적: 전사문, 요약문, 결정사항, 액션아이템 조회
- 대상 사용자: User
- 호출 기능: F009, F012, F013, F014

#### 6.8.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 회의 메타 정보 | Summary Card | object | Y | 서버값 | 읽기전용 | 제목, 일시, 상태 |
| 처리 상태 배지 | Badge | string | Y | processing/completed | 정의된 상태값 | |
| AI 요약 탭 | Rich Text | string | N | 없음 | 생성 완료 시 표시 | |
| 결정사항 탭 | List | array | N | 없음 | 항목별 텍스트 | |
| 액션아이템 탭 | Checklist | array | N | 없음 | 상태값 허용 | |
| 전사문 미리보기 | Transcript View | array | Y | 세그먼트 | 시간순 정렬 | |

#### 6.8.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 진입 | 접근 권한 | 데이터 로딩 | 상세 렌더링 | 오류 화면 표시 | AUTHZ_001, SERVER_001 |
| 회의록 생성 클릭 | 전사문 존재 | 생성중 배지, 버튼 비활성 | 요약 탭 갱신 | 실패 배지 표시 | DEPENDENCY_001 |
| 액션아이템 상태 변경 | 액션아이템 존재 | 체크 상태 변경 | 저장 완료 | 롤백 및 오류 토스트 | SERVER_001 |

#### 6.8.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/{id} | GET | 없음 | meeting_detail | User | AUTHZ_001, SERVER_001 |
| /api/meetings/{id}/summary | POST | source_version | summary_document | User | DEPENDENCY_001, CONFLICT_001 |
| /api/meetings/{id}/action-items/{item_id} | PATCH | status | action_item | User | VALIDATION_001, SERVER_001 |

### 6.9 전사 편집 (/meetings/:id/transcript)

- 목적: 전사문 및 화자명 수동 보정
- 대상 사용자: User
- 호출 기능: F010, F011

#### 6.9.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 전사 세그먼트 리스트 | Editable List | array | Y | 서버값 | 순서 유지 | |
| 세그먼트 텍스트 | Textarea | string | Y | 기존 텍스트 | 1자 이상 | |
| 화자 선택 | Select | string | Y | 기존 화자 | 존재하는 speaker_id | |
| 시작/종료 시각 | Time Input | integer | Y | 기존값 | start<end | ms 단위 |
| 저장 버튼 | Button | action | Y | 비활성 | 변경 시 활성화 | |
| 버전 배지 | Badge | integer | Y | 현재 버전 | 읽기전용 | |

#### 6.9.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 텍스트 수정 | 세그먼트 존재 | 변경 상태 표시 | 로컬 반영 | 없음 | 없음 |
| 저장 클릭 | 유효성 통과 | 로딩 | 새 버전 저장 | 오류 메시지 및 변경 유지 | VALIDATION_001, CONFLICT_001 |
| 세그먼트 병합 | 인접 세그먼트 선택 | 미리보기 갱신 | 병합 저장 | 충돌/검증 실패 | VALIDATION_001 |
| 세그먼트 분리 | 텍스트 커서 위치 존재 | 분리 미리보기 | 분리 저장 | 검증 실패 | VALIDATION_001 |

#### 6.9.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/{id}/transcript | GET | version | segments, speakers, version | User | AUTHZ_001 |
| /api/meetings/{id}/transcript | PUT | version, segments | new_version, segments | User | VALIDATION_001, CONFLICT_001, SERVER_001 |

### 6.10 회의록 공유 설정 (/meetings/:id/share)

- 목적: 회의록 열람 권한 설정
- 대상 사용자: User
- 호출 기능: F014

#### 6.10.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 공유 범위 | Radio | string | Y | private [ASSUMPTION] | private/link/specific | |
| 대상 사용자 입력 | Input/Autocomplete | string | N | 없음 | 사용자 식별값 형식 | specific 선택 시 |
| 만료일시 | Datetime Picker | string | N | 없음 | 현재 이후 | link/specific 선택 시 |
| 공유 링크 생성 버튼 | Button | action | N | 비활성 | link 선택 시 활성 | |
| 현재 권한 목록 | Table | array | Y | 서버값 | 중복 권한 금지 | |
| 권한 철회 버튼 | Button | action | N | 활성 | active 상태만 가능 | |

#### 6.10.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 공유 저장 클릭 | 유효한 범위 선택 | 로딩 | 권한 저장 및 목록 갱신 | 오류 토스트 | VALIDATION_001, SERVER_001 |
| 링크 생성 클릭 | link 선택 | 링크 표시 | 링크 생성 성공 | 생성 실패 | SERVER_001 |
| 권한 철회 클릭 | active 권한 존재 | 행 비활성화 | revoked 반영 | 실패 시 롤백 | SERVER_001 |

#### 6.10.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/meetings/{id}/shares | GET | 없음 | share_permissions | User | AUTHZ_001 |
| /api/meetings/{id}/shares | POST | share_type, target_user_id, expires_at | share_permission | User | VALIDATION_001, SERVER_001 |
| /api/meetings/{id}/shares/{share_id}/revoke | POST | 없음 | revoke_status | User | SERVER_001 |

### 6.11 검색 결과 (/search)

- 목적: 회의/발화/요약 검색
- 대상 사용자: User
- 호출 기능: F015

#### 6.11.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 검색어 | Search Input | string | Y | 없음 | 1~100자 | |
| 검색 유형 | Tabs | string | N | all | all/meetings/transcripts/actions | |
| 화자 필터 | Select | string | N | all | 존재하는 화자명 | |
| 기간 필터 | Date Range | object | N | 없음 | 시작<=종료 | |
| 결과 목록 | List | array | Y | 빈 목록 | 페이지네이션 | |
| 하이라이트 영역 | Rich Snippet | string | N | 없음 | 매칭 텍스트 강조 | |

#### 6.11.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 검색 실행 | 검색어 입력 | 로딩 | 결과 렌더링 | 오류 상태 | SERVER_001 |
| 필터 변경 | 기존 결과 존재 가능 | 재조회 | 결과 갱신 | 오류 토스트 | SERVER_001 |

#### 6.11.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/search | GET | q, type, speaker, start_date, end_date, page, size | results, page_info | User | VALIDATION_001, SERVER_001 |

### 6.12 내 설정 (/settings)

- 목적: 프로필 및 개인 설정 관리
- 대상 사용자: User
- 호출 기능: F017

#### 6.12.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 이름 | Input | string | Y | 현재 이름 | 1~50자 | |
| 기본 언어 | Select | string | Y | 현재 설정 | 지원 언어 목록 | |
| 알림 수신 | Toggle | boolean | N | true [ASSUMPTION] | boolean | |
| 기본 공유 범위 | Select | string | N | private [ASSUMPTION] | 허용값만 | |
| 계정 삭제 요청 버튼 | Button | action | N | 활성 | 재확인 필요 | |
| 저장 버튼 | Button | action | Y | 비활성 | 변경 시 활성 | |

#### 6.12.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 저장 클릭 | 유효성 통과 | 로딩 | 설정 저장 | 오류 토스트 | VALIDATION_001, SERVER_001 |
| 계정 삭제 요청 | 재확인 완료 | 경고 모달 | 요청 접수 | 실패 표시 | SERVER_001 |

#### 6.12.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/me | GET | 없음 | profile | User | AUTH_001 |
| /api/me | PATCH | name, default_language, notify_enabled, default_share_type | profile | User | VALIDATION_001, SERVER_001 |
| /api/me/delete-request | POST | confirm_text | request_status | User | VALIDATION_001, SERVER_001 |

### 6.13 관리자 대시보드 (/admin)

- 목적: 전체 서비스 운영 현황 모니터링
- 대상 사용자: Admin
- 호출 기능: F019, F020, F022

#### 6.13.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 총 사용자 수 카드 | Metric Card | number | Y | 0 | 0 이상 | |
| 처리중 작업 수 | Metric Card | number | Y | 0 | 0 이상 | |
| 실패 작업 수 | Metric Card | number | Y | 0 | 0 이상 | |
| 최근 오류 로그 | Table | array | Y | 빈 목록 | 최대 n건 [TBD] | |
| 최근 삭제 요청 | Table | array | Y | 빈 목록 | 날짜순 정렬 | |
| 빠른 이동 버튼 | Button Group | action | Y | 활성 | 각 관리 페이지 이동 | |

#### 6.13.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 진입 | Admin 권한 | 대시보드 로딩 | 지표/로그 렌더링 | 접근 거부/오류 | AUTHZ_001, SERVER_001 |
| 카드 클릭 | 관련 데이터 존재 | 상세 페이지 이동 | 관리 화면 진입 | 이동 실패 | SERVER_001 |

#### 6.13.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/dashboard | GET | 없음 | metrics, recent_logs, recent_requests | Admin | AUTHZ_001, SERVER_001 |

### 6.14 사용자 관리 (/admin/users)

- 목적: 사용자 조회 및 상태 변경
- 대상 사용자: Admin
- 호출 기능: F018

#### 6.14.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 검색어 | Search Input | string | N | 없음 | 0~100자 | 이메일/이름 |
| 상태 필터 | Select | string | N | all | active/suspended/deleted | |
| 사용자 테이블 | Table | array | Y | 빈 목록 | 페이지네이션 | |
| 상태 변경 액션 | Dropdown Action | string | N | 없음 | 허용 상태만 | |
| 상세 패널 | Side Panel | object | N | 닫힘 | 선택 시 오픈 | |
| 저장 버튼 | Button | action | N | 비활성 | 변경 시 활성 | |

#### 6.14.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 검색 실행 | 없음 | 목록 재조회 | 결과 표시 | 오류 토스트 | SERVER_001 |
| 상태 변경 저장 | 대상 사용자 존재 | 로딩 | 상태 반영 | 롤백 및 오류 | VALIDATION_001, SERVER_001 |

#### 6.14.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/users | GET | q, status, page, size | items, page_info | Admin | AUTHZ_001 |
| /api/admin/users/{id} | PATCH | status, reason | user | Admin | VALIDATION_001, SERVER_001 |

### 6.15 회의 데이터 관리 (/admin/meetings)

- 목적: 회의 데이터 조회, 삭제 요청 처리, 복구 판단
- 대상 사용자: Admin
- 호출 기능: F020

#### 6.15.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 회의 검색어 | Search Input | string | N | 없음 | 0~100자 | |
| 상태 필터 | Select | string | N | all | 정의된 상태값만 | |
| 회의 테이블 | Table | array | Y | 빈 목록 | 페이지네이션 | |
| 상세 보기 패널 | Drawer | object | N | 닫힘 | 선택 시 오픈 | |
| 삭제 처리 버튼 | Button | action | N | 활성 | 권한 필요 | |
| 복구/보존 메모 | Textarea | string | N | 없음 | 0~500자 | 운영 메모 |

#### 6.15.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 삭제 처리 클릭 | 대상 회의 존재 | 확인 모달 | 상태 반영 | 실패 표시 | SERVER_001 |
| 상세 보기 클릭 | 대상 회의 존재 | 패널 오픈 | 상세 데이터 표시 | 조회 실패 | SERVER_001 |

#### 6.15.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/meetings | GET | q, status, page, size | items, page_info | Admin | AUTHZ_001 |
| /api/admin/meetings/{id} | GET | 없음 | meeting_admin_detail | Admin | AUTHZ_001 |
| /api/admin/meetings/{id}/delete | POST | reason | delete_status | Admin | SERVER_001 |

### 6.16 처리 작업 관리 (/admin/jobs)

- 목적: 전사/요약 작업 모니터링 및 재처리
- 대상 사용자: Admin
- 호출 기능: F019

#### 6.16.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 작업 유형 필터 | Select | string | N | all | transcript/summary/upload | |
| 상태 필터 | Select | string | N | failed | queued/running/succeeded/failed/canceled | |
| 작업 테이블 | Table | array | Y | 빈 목록 | 페이지네이션 | |
| 에러 카테고리 | Badge | string | N | 없음 | 정의된 에러분류 | |
| 재처리 버튼 | Button | action | N | 활성 | failed만 가능 | |
| 작업 상세 패널 | Drawer | object | N | 닫힘 | 선택 시 오픈 | |

#### 6.16.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 재처리 클릭 | failed 상태 | 로딩, 상태 갱신 | queued/running 전환 | 실패 토스트 | DEPENDENCY_001, SERVER_001 |
| 필터 변경 | 없음 | 재조회 | 목록 갱신 | 오류 토스트 | SERVER_001 |

#### 6.16.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/jobs | GET | job_type, status, page, size | items, page_info | Admin | AUTHZ_001 |
| /api/admin/jobs/{id}/retry | POST | 없음 | job | Admin | CONFLICT_001, DEPENDENCY_001, SERVER_001 |

### 6.17 정책/보관 관리 (/admin/policies)

- 목적: 데이터 보관/삭제/공유 정책 관리
- 대상 사용자: Admin
- 호출 기능: F021

#### 6.17.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 원본 음성 보관 정책 | Select | string | Y | current | 정책 목록 | 실제 기간 [법무검토] |
| 전사문 보관 정책 | Select | string | Y | current | 정책 목록 | |
| 삭제 요청 승인 방식 | Radio | string | Y | manual [ASSUMPTION] | manual/auto | |
| 공유 기본값 | Select | string | Y | private | 허용값만 | |
| 정책 설명 메모 | Textarea | string | N | 없음 | 0~1000자 | |
| 저장 버튼 | Button | action | Y | 비활성 | 변경 시 활성 | |

#### 6.17.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 저장 클릭 | 유효한 정책 값 | 로딩 | 정책 저장 | 오류 표시 | VALIDATION_001, SERVER_001 |

#### 6.17.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/policies | GET | 없음 | policies | Admin | AUTHZ_001 |
| /api/admin/policies | PUT | audio_retention_policy, transcript_retention_policy, delete_mode, default_share_type, note | policies | Admin | VALIDATION_001, SERVER_001 |

### 6.18 감사로그 조회 (/admin/audit)

- 목적: 주요 행위 추적 및 감사 대응
- 대상 사용자: Admin
- 호출 기능: F022

#### 6.18.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| 기간 필터 | Date Range | object | N | 최근 7일 [ASSUMPTION] | 시작<=종료 | |
| 행위 유형 필터 | Select | string | N | all | 정의된 action_type | |
| 주체 검색 | Input | string | N | 없음 | 0~100자 | |
| 감사로그 테이블 | Table | array | Y | 빈 목록 | 페이지네이션 | |
| 상세 JSON 보기 | Modal | object | N | 닫힘 | 선택 시 오픈 | 민감정보 마스킹 |
| 내보내기 버튼 | Button | action | N | 활성 | 권한 필요 | 형식 [TBD] |

#### 6.18.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 필터 적용 | 없음 | 재조회 | 로그 표시 | 오류 표시 | SERVER_001 |
| 상세 보기 클릭 | 로그 존재 | 모달 오픈 | 메타데이터 표시 | 조회 실패 | SERVER_001 |

#### 6.18.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/audit | GET | start_date, end_date, action_type, actor, page, size | items, page_info | Admin | AUTHZ_001, SERVER_001 |

## 7. 기능 명세서

### FUNC-001: 회원가입

- 기능ID: F001
- 사용 페이지: /signup
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| name | string | Y | 사용자 이름 | 1~50자 |
| email | string | Y | 로그인 이메일 | 이메일 형식, 중복 불가 |
| password | string | Y | 비밀번호 | 정책 [백엔드정의] |
| terms_agreed | boolean | Y | 약관 동의 여부 | true 필요 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| user_id | string | 생성된 사용자 식별자 |
| signup_status | string | 생성 결과 상태 |

- 처리 로직:
  1. 입력값 유효성 검증
  2. 이메일 중복 확인
  3. 비밀번호 해시 저장
  4. 사용자 상태 active로 생성 [ASSUMPTION]
  5. 감사로그 기록
- 예외 케이스:
  - 이메일 중복 → 가입 중단 → DUPLICATE_001
  - 약관 미동의 → 가입 중단 → VALIDATION_001

### FUNC-002: 로그인

- 기능ID: F002
- 사용 페이지: /login
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| email | string | Y | 로그인 이메일 | 이메일 형식 |
| password | string | Y | 비밀번호 | 공백 불가 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| access_token | string | 접근 토큰 |
| refresh_token | string | 갱신 토큰 |
| user | object | 사용자 기본 정보 |

- 처리 로직:
  1. 계정 존재 여부 확인
  2. 비밀번호 검증
  3. 계정 상태 확인
  4. 세션/토큰 발급
  5. 마지막 로그인 시각 갱신
- 예외 케이스:
  - 계정 없음 또는 비밀번호 불일치 → AUTH_001
  - 정지 계정 → AUTH_002
  - 과도한 로그인 시도 → RATE_LIMIT_001

### FUNC-003: 회의 생성

- 기능ID: F003
- 사용 페이지: /meetings/new
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| title | string | Y | 회의 제목 | 1~120자 |
| scheduled_at | string | N | 예정 일시 | datetime 형식 |
| language | string | Y | 회의 언어 | 지원 언어 |
| participant_note | string | N | 참여자 메모 | 0~500자 |
| source_type | string | Y | live/upload | 정의된 값만 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| meeting_id | string | 회의 ID |
| status | string | 초기 상태 |

- 처리 로직:
  1. 사용자 권한 확인
  2. 입력값 검증
  3. Meeting 생성
  4. owner_id 연결
  5. 감사로그 기록
- 예외 케이스:
  - 제목 누락 → VALIDATION_001
  - 잘못된 언어값 → VALIDATION_001

### FUNC-004: 회의 목록 조회

- 기능ID: F004
- 사용 페이지: /meetings
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| q | string | N | 검색어 | 0~100자 |
| status | string | N | 회의 상태 | 허용값만 |
| start_date | string | N | 시작일 | date 형식 |
| end_date | string | N | 종료일 | date 형식 |
| page | integer | N | 페이지 번호 | 1 이상 |
| size | integer | N | 페이지 크기 | 최대값 [백엔드정의] |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| items | array | 회의 목록 |
| page_info | object | 페이지 정보 |

- 처리 로직:
  1. 사용자 소유/참여 권한 범위 내 데이터 조회
  2. 필터 적용
  3. 정렬 및 페이지네이션 처리
- 예외 케이스:
  - 잘못된 페이지 값 → VALIDATION_001

### FUNC-005: 브라우저 녹음 시작

- 기능ID: F005
- 사용 페이지: /meetings/:id/live
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string | Y | 대상 회의 ID | 존재해야 함 |
| device_meta | object | Y | 입력 장치 정보 | 브라우저 권한 필요 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| recording_session_id | string | 녹음 세션 ID |
| status | string | recording |

- 처리 로직:
  1. 회의 접근 권한 확인
  2. 회의 상태 draft/completed 여부 확인
  3. recording_session 생성
  4. Meeting 상태를 recording으로 전환
- 예외 케이스:
  - 장치 권한 거부 → DEVICE_001
  - 이미 recording 상태 → CONFLICT_001

### FUNC-006: 브라우저 녹음 종료

- 기능ID: F006
- 사용 페이지: /meetings/:id/live
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| recording_session_id | string | Y | 종료할 세션 ID | 유효한 세션 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| audio_asset_id | string | 저장된 음성 ID |
| job_id | string | 후처리 작업 ID |

- 처리 로직:
  1. 세션 활성 여부 확인
  2. 녹음 종료 처리
  3. 오디오 저장
  4. 전사/요약 후처리 작업 생성
  5. Meeting 상태를 processing으로 전환
- 예외 케이스:
  - 세션 없음 → RESOURCE_001
  - 저장 실패 → SERVER_001

### FUNC-007: 음성 파일 업로드

- 기능ID: F007
- 사용 페이지: /meetings/upload
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| file_name | string | Y | 파일명 | 확장자 허용 |
| mime_type | string | Y | 파일 타입 | 허용 MIME |
| size | integer | Y | 파일 크기 | 최대값 [백엔드정의] |
| meeting_id | string | N | 연결 회의 ID | 존재 시 권한 필요 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| upload_url | string | 업로드 URL |
| audio_asset_id | string | 음성 자산 ID |

- 처리 로직:
  1. 파일 메타 검증
  2. 업로드 대상 생성
  3. presigned URL 또는 업로드 세션 반환 [백엔드정의]
  4. 업로드 완료 후 AudioAsset 상태 갱신
- 예외 케이스:
  - 파일 형식 불가 → VALIDATION_002
  - 용량 초과 → FILE_001

### FUNC-008: 스트리밍 전사 처리

- 기능ID: F008
- 사용 페이지: /meetings/:id/live
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| session_id | string | Y | 녹음 세션 ID | 유효 세션 |
| chunk_seq | integer | Y | 청크 순번 | 0 이상, 증가 |
| audio_chunk | binary/string | Y | 오디오 청크 | 비어있지 않음 |
| idempotency_key | string | Y | 중복 처리 방지 키 | 요청별 고유 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| partial_segments | array | 부분 전사 결과 |

- 처리 로직:
  1. 세션 유효성 확인
  2. idempotency_key 중복 여부 확인
  3. 청크 순서 검증
  4. 외부 STT 호출
  5. 부분 전사 저장 및 반환
- 예외 케이스:
  - 동일 키 재전송 → 기존 결과 반환 → CONFLICT_002
  - 외부 STT 실패 → DEPENDENCY_001
  - 과도한 청크 전송 → RATE_LIMIT_001

### FUNC-009: 배치 전사 처리

- 기능ID: F009
- 사용 페이지: /meetings/:id, /meetings/upload
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| audio_asset_id | string | Y | 음성 자산 ID | ready/uploaded 상태 |
| language | string | Y | 전사 언어 | 지원 언어 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| transcript_segments | array | 전체 전사 세그먼트 |
| transcript_version | integer | 전사 버전 |

- 처리 로직:
  1. AudioAsset 상태 확인
  2. 전사 작업 생성 또는 실행
  3. 외부 STT 호출
  4. 세그먼트 저장
  5. Meeting 상태 갱신
- 예외 케이스:
  - 자산 상태 부적합 → CONFLICT_001
  - 외부 STT 실패 → DEPENDENCY_001

### FUNC-010: 화자 식별/매핑

- 기능ID: F010
- 사용 페이지: /meetings/:id/live, /meetings/:id/transcript
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string | Y | 회의 ID | 존재 필요 |
| segment_ids | array | Y | 대상 세그먼트 | 1개 이상 |
| speaker_mapping | object | N | 수동 매핑 정보 | speaker_id 유효 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| speakers | array | 화자 목록 |
| updated_segments | array | 갱신된 세그먼트 |

- 처리 로직:
  1. 자동 감지 결과 생성 또는 조회
  2. 사용자 수정값 반영
  3. 세그먼트-화자 연결 갱신
- 예외 케이스:
  - 존재하지 않는 화자 지정 → VALIDATION_001

### FUNC-011: 전사문 편집

- 기능ID: F011
- 사용 페이지: /meetings/:id/transcript
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| version | integer | Y | 현재 편집 기준 버전 | 최신 또는 허용 버전 |
| segments | array | Y | 편집된 세그먼트 목록 | 각 세그먼트 유효성 충족 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| new_version | integer | 새 버전 번호 |
| segments | array | 저장된 세그먼트 |

- 처리 로직:
  1. 버전 충돌 확인
  2. 세그먼트 검증
  3. 편집본 저장
  4. 이전 SummaryDocument를 outdated 처리
  5. 감사로그 기록
- 예외 케이스:
  - 최신 버전 아님 → CONFLICT_001
  - start/end 역전 → VALIDATION_001

### FUNC-012: AI 회의록 생성

- 기능ID: F012
- 사용 페이지: /meetings/:id
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string | Y | 회의 ID | 존재 필요 |
| source_version | integer | Y | 요약 기준 전사 버전 | 존재하는 버전 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| summary_document | object | 요약 결과 |
| status | string | 생성 상태 |

- 처리 로직:
  1. 전사문 존재 여부 확인
  2. 이미 동일 버전 요약 존재 시 재사용 또는 재생성 정책 적용 [TBD]
  3. 외부 LLM 호출
  4. summary, decisions, risks, action items 저장
  5. SummaryDocument 상태 completed 전환
- 예외 케이스:
  - 전사문 없음 → RESOURCE_001
  - 외부 LLM 실패 → DEPENDENCY_001

### FUNC-013: 액션아이템 추출

- 기능ID: F013
- 사용 페이지: /meetings/:id
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string | Y | 회의 ID | 존재 필요 |
| summary_document_id | string | N | 요약 문서 ID | 존재 시 연결 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| action_items | array | 추출된 액션아이템 |

- 처리 로직:
  1. 요약 결과 또는 전사문에서 액션 후보 추출
  2. assignee/due_date는 모델 추론값 또는 빈값 허용 [ASSUMPTION]
  3. 액션아이템 저장
- 예외 케이스:
  - 추출 불가 → 빈 배열 반환, 오류 아님

### FUNC-014: 공유 권한 설정

- 기능ID: F014
- 사용 페이지: /meetings/:id/share
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| share_type | string | Y | private/link/specific | 허용값만 |
| target_user_id | string | N | 특정 사용자 ID | specific일 때 필요 |
| expires_at | string | N | 만료일시 | 현재 이후 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| share_permission | object | 저장된 권한 정보 |

- 처리 로직:
  1. 소유권 확인
  2. share_type별 필수값 검증
  3. 권한 생성 또는 갱신
  4. 공유 토큰 생성 [백엔드정의]
- 예외 케이스:
  - specific인데 대상 없음 → VALIDATION_001
  - 만료일시 과거값 → VALIDATION_001

### FUNC-015: 회의/발화 검색

- 기능ID: F015
- 사용 페이지: /search, /meetings
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| q | string | Y | 검색어 | 1~100자 |
| type | string | N | 검색 대상 유형 | 허용값만 |
| speaker | string | N | 화자명 | 문자열 |
| start_date | string | N | 시작일 | date 형식 |
| end_date | string | N | 종료일 | date 형식 |
| page | integer | N | 페이지 번호 | 1 이상 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| results | array | 검색 결과 |
| page_info | object | 페이지 정보 |

- 처리 로직:
  1. 사용자 접근 가능한 회의 범위 필터링
  2. 제목/전사/요약/액션아이템 인덱스 검색
  3. 하이라이트 조합 후 반환
- 예외 케이스:
  - 검색어 없음 → VALIDATION_001

### FUNC-016: 처리 완료 알림

- 기능ID: F016
- 사용 페이지: 시스템 전역
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| user_id | string | Y | 수신자 | 존재 필요 |
| channel | string | Y | email/push/sms | 허용값만 |
| template_code | string | Y | 알림 템플릿 | 정의된 코드 |
| payload_ref | string | Y | 참조 리소스 | 존재 필요 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| notification_id | string | 알림 ID |
| send_status | string | 발송 상태 |

- 처리 로직:
  1. 사용자 알림 수신 설정 확인
  2. 채널별 발송 큐 적재
  3. 발송 결과 기록
- 예외 케이스:
  - 채널 미지원 → VALIDATION_001
  - 발송 실패 → DEPENDENCY_001

### FUNC-017: 개인 설정 수정

- 기능ID: F017
- 사용 페이지: /settings
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| name | string | Y | 사용자 이름 | 1~50자 |
| default_language | string | Y | 기본 언어 | 지원 언어 |
| notify_enabled | boolean | N | 알림 수신 여부 | boolean |
| default_share_type | string | N | 기본 공유 범위 | 허용값만 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| profile | object | 갱신된 프로필 |

- 처리 로직:
  1. 입력값 검증
  2. 사용자 설정 저장
  3. 감사로그 기록
- 예외 케이스:
  - 언어값 오류 → VALIDATION_001

### FUNC-018: 관리자 사용자 관리

- 기능ID: F018
- 사용 페이지: /admin/users
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| user_id | string | Y | 대상 사용자 | 존재 필요 |
| status | string | Y | 변경 상태 | active/suspended/deleted |
| reason | string | N | 변경 사유 | 0~500자 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| user | object | 변경된 사용자 정보 |

- 처리 로직:
  1. Admin 권한 검증
  2. 대상 사용자 존재 확인
  3. 허용 상태 전이 검증
  4. 상태 변경 및 감사로그 기록
- 예외 케이스:
  - 자기 자신 삭제/정지 제한 → VALIDATION_001 [ASSUMPTION]

### FUNC-019: 작업 모니터링/재처리

- 기능ID: F019
- 사용 페이지: /admin, /admin/jobs
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| job_id | string | Y | 대상 작업 ID | 존재 필요 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| job | object | 갱신된 작업 정보 |

- 처리 로직:
  1. Admin 권한 확인
  2. failed/canceled 상태인지 확인
  3. 재시도 횟수 정책 확인 [TBD]
  4. 새 작업 또는 동일 작업 재큐잉
- 예외 케이스:
  - running 상태 재처리 요청 → CONFLICT_001
  - 외부 의존성 불가 → DEPENDENCY_001

### FUNC-020: 회의 데이터 관리

- 기능ID: F020
- 사용 페이지: /admin/meetings
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string | Y | 대상 회의 | 존재 필요 |
| reason | string | N | 처리 사유 | 0~500자 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| delete_status | string | 삭제 처리 결과 |

- 처리 로직:
  1. Admin 권한 확인
  2. 회의 상태/삭제 요청 여부 확인
  3. soft delete 또는 삭제 예약 처리 [ASSUMPTION]
  4. 감사로그 기록
- 예외 케이스:
  - 이미 삭제됨 → CONFLICT_001

### FUNC-021: 정책 관리

- 기능ID: F021
- 사용 페이지: /admin/policies
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| audio_retention_policy | string | Y | 원본 음성 보관 정책 | 허용 정책값 |
| transcript_retention_policy | string | Y | 전사문 보관 정책 | 허용 정책값 |
| delete_mode | string | Y | manual/auto | 허용값만 |
| default_share_type | string | Y | 기본 공유값 | 허용값만 |
| note | string | N | 운영 메모 | 0~1000자 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| policies | object | 저장된 정책 |

- 처리 로직:
  1. Admin 권한 검증
  2. 정책값 유효성 검증
  3. 정책 저장
  4. 변경 감사로그 기록
- 예외 케이스:
  - 미허용 정책값 → VALIDATION_001

### FUNC-022: 감사로그 조회

- 기능ID: F022
- 사용 페이지: /admin, /admin/audit
- Input:

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| start_date | string | N | 조회 시작일 | date 형식 |
| end_date | string | N | 조회 종료일 | date 형식 |
| action_type | string | N | 행위 유형 | 정의된 값 |
| actor | string | N | 행위 주체 검색어 | 0~100자 |

- Output:

| 필드명 | 타입 | 설명 |
|--------|------|------|
| items | array | 감사로그 목록 |
| page_info | object | 페이지 정보 |

- 처리 로직:
  1. Admin 권한 확인
  2. 민감 메타데이터 마스킹 적용
  3. 필터 기반 조회 및 페이지네이션
- 예외 케이스:
  - 권한 없음 → AUTHZ_001

## 8. 상태 모델

### 8.1 Meeting 상태 모델

- 상태 목록: draft, recording, uploaded, processing, completed, failed, archived, deleted

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| draft | recording | 녹음 시작 | User | 접근 권한 보유 |
| draft | uploaded | 파일 업로드 완료 | User | 업로드 성공 |
| recording | processing | 녹음 종료 | User | 오디오 저장 성공 |
| uploaded | processing | 배치 전사 시작 | System | AudioAsset ready |
| processing | completed | 전사/요약 완료 | System | 핵심 작업 성공 |
| processing | failed | 처리 실패 | System | 재시도 한도 또는 치명 오류 |
| failed | processing | 재처리 | Admin/System | 재처리 승인 |
| completed | archived | 보관 처리 | Admin/System | 보관 정책 적용 |
| archived | deleted | 삭제 처리 | Admin/System | 삭제 정책 충족 |
| completed | deleted | 즉시 삭제 | Admin | 운영자 삭제 승인 |

- 불변 조건
  - deleted 상태에서는 열람/편집 불가
  - recording 상태에서는 중복 녹음 시작 불가
  - processing 상태에서는 새 녹음 시작 불가

### 8.2 AudioAsset 상태 모델

- 상태 목록: pending, uploading, uploaded, processing, ready, failed, deleted

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| pending | uploading | 업로드 시작 | User/System | 업로드 세션 생성 |
| uploading | uploaded | 업로드 완료 | User/System | 파일 검증 성공 |
| uploaded | processing | 전사 전처리 시작 | System | 작업 큐 등록 |
| processing | ready | 전처리 완료 | System | 전사 가능 |
| processing | failed | 전처리 실패 | System | 오류 발생 |
| failed | processing | 재처리 | Admin/System | 재시도 허용 |
| ready | deleted | 삭제 | Admin/System | 삭제 정책 충족 |

- 불변 조건
  - deleted 상태 파일은 다운로드 불가
  - uploading 중 동일 파일 완료 처리 중복 생성 금지

### 8.3 TranscriptSegment 상태 모델

- 상태 목록: draft, generated, edited, confirmed

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| draft | generated | STT 결과 저장 | System | 생성 성공 |
| generated | edited | 사용자 수정 | User | 편집 저장 성공 |
| edited | confirmed | 최종 확정 | User | 명시적 확정 [ASSUMPTION] |
| generated | confirmed | 수정 없이 확정 | User | 확정 요청 |

- 불변 조건
  - confirmed 상태 세그먼트는 직접 수정 시 새 버전 생성
  - edited/confirmed 상태 변경 시 SummaryDocument는 outdated 처리

### 8.4 SummaryDocument 상태 모델

- 상태 목록: pending, generating, completed, failed, outdated

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| pending | generating | 회의록 생성 요청 | User/System | 전사문 존재 |
| generating | completed | LLM 생성 성공 | System | 저장 성공 |
| generating | failed | LLM 생성 실패 | System | 오류 발생 |
| completed | outdated | 전사문 수정 | System | source_version 불일치 |
| outdated | generating | 재생성 요청 | User/System | 새 버전 존재 |
| failed | generating | 재시도 | User/Admin/System | 재시도 허용 |

- 불변 조건
  - outdated 문서는 최신 회의록으로 표시하지 않음
  - generating 중 중복 생성 요청은 단일 작업으로 병합 또는 거절 [TBD]

### 8.5 ActionItem 상태 모델

- 상태 목록: open, confirmed, done, dropped

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| open | confirmed | 사용자 확인 | User | 항목 검토 완료 |
| open | done | 즉시 완료 처리 | User | 완료 판단 |
| confirmed | done | 완료 체크 | User | 권한 보유 |
| open | dropped | 폐기 | User | 불필요 판단 |
| confirmed | dropped | 폐기 | User | 불필요 판단 |

- 불변 조건
  - dropped 상태는 기본 목록에서 숨길 수 있으나 검색에서는 정책에 따라 노출 [TBD]

### 8.6 SharePermission 상태 모델

- 상태 목록: active, revoked, expired

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| active | revoked | 권한 철회 | User/Admin | 소유권 또는 관리자 권한 |
| active | expired | 만료시각 도달 | System | expires_at 경과 |

- 불변 조건
  - revoked/expired 권한으로 회의 열람 불가

### 8.7 ProcessingJob 상태 모델

- 상태 목록: queued, running, succeeded, failed, canceled

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| queued | running | 워커 할당 | System | 실행 가능 |
| running | succeeded | 작업 완료 | System | 성공 저장 |
| running | failed | 작업 실패 | System | 오류 발생 |
| failed | queued | 재처리 | Admin/System | 재시도 허용 |
| queued | canceled | 취소 | Admin/System | 실행 전 |
| running | canceled | 강제 취소 | Admin | 운영자 중단 |

- 불변 조건
  - running 상태 동일 job_type 중복 실행 방지
  - 결제/예약 도메인은 아니므로 환불 상태 없음

## 9. 권한 매트릭스

| 리소스 | Admin | Operator | Provider | User | Guest |
|--------|-------|----------|----------|------|-------|
| 홈 콘텐츠 조회 | Y | - | - | Y | Y |
| 회원가입/로그인 | Y | - | - | - | Y |
| 내 프로필 조회/수정 | Y(자기자신) | - | - | Y | - |
| 회의 생성 | Y | - | - | Y | - |
| 본인 회의 조회 | Y | - | - | Y | - |
| 타인 회의 조회 | 제한적 [TBD] | - | - | 공유 권한 있을 때만 | - |
| 회의 녹음 시작/종료 | Y | - | - | Y(소유/권한 보유) | - |
| 음성 업로드 | Y | - | - | Y | - |
| 전사문 편집 | Y | - | - | Y(소유/편집 권한) | - |
| 요약 생성 | Y | - | - | Y | - |
| 공유 권한 관리 | Y | - | - | Y(소유자) | - |
| 검색 | Y | - | - | Y(권한 범위 내) | - |
| 사용자 관리 | Y | - | - | - | - |
| 회의 데이터 관리 | Y | - | - | - | - |
| 작업 재처리 | Y | - | - | - | - |
| 정책 관리 | Y | - | - | - | - |
| 감사로그 조회 | Y | - | - | - | - |

## 10. Error Code Standard

| 코드 | 의미 | 사용자 메시지 | 재시도 | 로그레벨 |
|------|------|---------------|--------|----------|
| AUTH_001 | 인증 실패 | 로그인 정보를 확인해주세요 | N | WARN |
| AUTH_002 | 계정 상태 제한 | 계정 사용이 제한되었습니다 | N | WARN |
| AUTHZ_001 | 권한 없음 | 접근 권한이 없습니다 | N | WARN |
| VALIDATION_001 | 일반 입력 오류 | 입력 정보를 확인해주세요 | N | INFO |
| VALIDATION_002 | 파일 입력 오류 | 업로드 가능한 파일인지 확인해주세요 | N | INFO |
| DUPLICATE_001 | 중복 데이터 | 이미 존재하는 정보입니다 | N | INFO |
| RESOURCE_001 | 리소스 없음 | 요청한 정보를 찾을 수 없습니다 | N | INFO |
| CONFLICT_001 | 상태 충돌 | 현재 상태에서는 처리할 수 없습니다 | N | INFO |
| CONFLICT_002 | 중복 요청 | 이미 처리된 요청입니다 | N | INFO |
| FILE_001 | 파일 제한 초과 | 파일 크기 또는 형식을 확인해주세요 | N | INFO |
| DEVICE_001 | 장치 접근 실패 | 마이크 권한 또는 장치를 확인해주세요 | Y | WARN |
| NETWORK_001 | 네트워크 오류 | 네트워크 상태를 확인한 뒤 다시 시도해주세요 | Y | WARN |
| RATE_LIMIT_001 | 요청 한도 초과 | 잠시 후 다시 시도해주세요 | Y | WARN |
| DEPENDENCY_001 | 외부 의존성 실패 | 외부 처리 중 문제가 발생했습니다 | Y | ERROR |
| SERVER_001 | 서버 오류 | 잠시 후 다시 시도해주세요 | Y | ERROR |

## 11. 정책 / 보안

### 11.1 핵심 정책

| 정책 | 내용 |
|------|------|
| 계정 정책 | 이메일 기반 인증 제공, 비밀번호 정책은 [백엔드정의] |
| 회의 접근 정책 | 회의 소유자 또는 공유 권한 보유자만 열람 가능 |
| 관리자 접근 정책 | 관리자 페이지는 Admin 역할만 접근 가능 |
| 공유 정책 | 기본 공유 범위는 private [ASSUMPTION], 링크 공유는 만료 설정 가능 |
| 전사 수정 정책 | 수정 시 새 버전 생성, 기존 요약은 outdated 처리 |
| 삭제 정책 | 사용자 삭제 요청과 관리자 삭제는 soft delete 우선 [ASSUMPTION] |
| 보관 정책 | 원본 음성/전사문 보관 기간은 [법무검토] |
| 알림 정책 | 처리 완료/실패 알림은 사용자 설정에 따름 |
| 감사 정책 | 로그인, 회의 생성, 삭제, 정책 변경, 관리자 행위는 AuditLog 기록 |
| 민감정보 정책 | 요약 생성 전 마스킹 적용 여부는 [TBD] |

### 11.2 보안 요구사항

| 위협 | 대응 방안 |
|------|-----------|
| SQL Injection | ORM/Prepared Statement 사용 |
| XSS | 출력 이스케이프, 리치텍스트 제한, CSP 적용 |
| CSRF | 쿠키 인증 사용 시 CSRF 방어 적용 [백엔드정의] |
| 인증 우회 | Access/Refresh 토큰 검증, 세션 만료 처리 |
| 권한 오남용 | 리소스 단위 권한 + 행 단위 소유권 검사 |
| 무단 공유 | 공유 토큰 만료/철회 기능, 비인가 접근 차단 |
| 파일 업로드 악용 | MIME/확장자/크기 검증, 저장소 격리 |
| 대량 요청/크롤링 | 사용자/IP 기준 Rate Limit 적용 |
| 중복 전사 요청 | idempotency_key 기반 중복 방지 |
| 민감정보 노출 | 로그/감사 데이터 마스킹, 최소 수집 원칙 |
| 관리자 오남용 | 관리자 행위 전수 감사로그 기록 |
| 외부 API 장애 | 재시도 큐, 실패 상태 표시, 수동 재처리 지원 |

### 11.3 PII 처리 / 보존 / 삭제 정책

| 항목 | 처리 원칙 |
|------|-----------|
| 수집 데이터 | 이메일, 이름, 음성 파일, 전사문, 회의 메타데이터 |
| 민감 가능 데이터 | 음성 내용 내 개인정보/업무기밀 포함 가능 |
| 저장 최소화 | 목적 달성에 필요한 데이터만 저장, 추가 필드는 [TBD] |
| 원본 음성 보관 | 기간/삭제 기준은 [법무검토] |
| 전사문 보관 | 조직 정책 또는 사용자 설정 기준 [TBD] |
| 삭제 방식 | 사용자 삭제 요청 시 soft delete 후 파기 배치 [ASSUMPTION] |
| 복구 가능 기간 | [TBD] |
| 완전 삭제 대상 | 음성 파일, 전사문, 요약문, 공유 토큰, 검색 인덱스 반영본 |
| 제3자 제공 | 외부 STT/LLM API 호출 범위 내 처리, 계약/약관은 [법무검토] |

### 11.4 Abuse / Rate Limit 정책

| 시나리오 | 대응 |
|----------|------|
| 로그인 시도 반복 | 계정/IP 기준 제한, 지연 또는 차단 |
| 스트리밍 청크 과다 전송 | 세션당 요청 속도 제한 |
| 대량 파일 업로드 | 사용자당 동시 업로드 수 제한 [TBD] |
| 대량 회의 생성 | 사용자당 생성 빈도 제한 [TBD] |
| 검색 크롤링 | 페이지네이션 제한, 비정상 패턴 탐지 |
| 공유 링크 무차별 접근 | 토큰 난수화, 만료, 요청 제한 |

## 12. 데이터 마이그레이션 전략

- **기존 시스템**: [ASSUMPTION] 없음
- **이관 대상 데이터**
  - 기존 회의 녹음 파일 [있을 경우]
  - 기존 텍스트 회의록 [있을 경우]
  - 사용자 계정 정보 [있을 경우]
- **이관 방식**
  - 신규 서비스 기준 스키마 정의
  - 파일은 저장소 업로드 후 AudioAsset 생성
  - 기존 텍스트 회의록은 TranscriptSegment 또는 SummaryDocument로 매핑 [TBD]
  - 사용자 매핑 키는 이메일 기준 [ASSUMPTION]
- **검증 방법**
  - 샘플 데이터 수동 검수
  - 총 건수 비교
  - 파일 재생 가능 여부 확인
  - 전사/요약 연결 무결성 확인
- **주의사항**
  - 기존 음성 파일 포맷 호환성 확인 필요
  - 개인정보 이전 동의 범위는 [법무검토]

## 13. 로드맵

### Phase 0: 사전 준비 ([TBD]주)
- [ ] 사용자 시나리오 확정
- [ ] 외부 STT/LLM 공급자 선정
- [ ] 저장/삭제/보관 정책 검토
- [ ] 관리자 운영 프로세스 정의

### Phase 1: MVP ([TBD]주)
- [ ] 회원가입/로그인
- [ ] 회의 생성/목록/상세
- [ ] 브라우저 녹음
- [ ] 파일 업로드
- [ ] 스트리밍/배치 전사
- [ ] 화자 분리
- [ ] 전사 편집
- [ ] AI 요약/액션아이템
- [ ] 검색
- [ ] 공유 설정
- [ ] 관리자 대시보드/사용자/작업 관리

### Phase 2: 확장 ([TBD]주)
- [ ] 이메일 알림
- [ ] 액션아이템 협업 강화
- [ ] 외부 캘린더/메신저 연동
- [ ] 다국어 회의 지원 확장
- [ ] 조직 단위 공유 정책

### Phase 3: 고도화 ([TBD]주)
- [ ] 회의 템플릿 자동화
- [ ] 요약 품질 피드백 루프
- [ ] 지식베이스 축적/추천
- [ ] 외부 문서 도구 연동
- [ ] 보안/감사 고도화

## 14. NFR 체크리스트

| 항목 | 적용 범위 | 구현 방향 | 검증 |
|------|-----------|-----------|------|
| 접근성 (WCAG 2.1) | 로그인, 목록, 상세, 편집, 관리자 | 키보드 탐색, 명도 대비, 라벨 연결 | 주요 화면 수동 점검 + 자동 점검 |
| 국제화 (i18n) | UI 문구, 언어 선택, 날짜 포맷 | 다국어 리소스 분리, 언어별 포맷 처리 | 언어 전환 테스트 |
| 성능 (Core Web Vitals) | 목록/상세/검색 | 지연 로딩, 분할 렌더링, 큰 전사문 가상스크롤 | CWV 측정 [TBD] |
| 캐싱/페이지네이션 | 회의 목록, 검색, 관리자 테이블 | 서버 페이지네이션, 필터 캐시 | 대량 데이터 시 응답 점검 |
| 알림 (Email/SMS/Push) | 처리 완료/실패/공유 | 이벤트 기반 비동기 발송 | 발송 성공/실패 로그 검증 |
| 감사로그 (Audit) | 인증, 생성, 삭제, 정책 변경, 관리자 행위 | 표준 이벤트 스키마 기록 | 로그 조회/추적 점검 |
| 데이터 보존/삭제 정책 | 음성, 전사, 요약, 계정 | soft delete + 배치 파기 [ASSUMPTION] | 삭제 요청 후 데이터 비노출 확인 |
| 보안 | 인증/인가/업로드/공유 | 토큰 검증, 행단위 권한, 업로드 검증 | 권한 침투 테스트 |
| 가용성 | 전사/요약 처리 | 실패 재시도, 작업 큐 분리 | 장애 시 재처리 성공 여부 |
| 관측성 | API, Job, 외부 호출 | 구조화 로그, 작업 상태 추적 | 실패 원인 추적 가능 여부 |

## 15. Gap Register

| ID | Gap | 영향도(H/M/L) | 질문(결정 필요) | 옵션/가정 | 결정 필요자 |
|----|-----|---------------|-----------------|-----------|-------------|
| G001 | 실시간 전사와 업로드 후 전사 중 우선 구현 범위 | H | MVP에서 둘 다 포함할지, 하나만 먼저 구현할지? | [OPTION A] 실시간+업로드 동시 / [OPTION B] 업로드 우선 | PM |
| G002 | 화자 분리 정확도 보정 방식 | H | 자동 화자 분리만 제공할지, 수동 매핑 편집까지 필수로 볼지? | [OPTION A] 자동만 / [OPTION B] 자동+수동 편집 | PM |
| G003 | 원본 음성 보관 정책 | H | 원본 음성을 계속 저장할지, 전사 완료 후 삭제 옵션을 둘지? | [OPTION A] 보관 / [OPTION B] 사용자 선택 삭제 | 법무 |
| G004 | 회의 공유 기본 정책 | H | 기본값을 개인 비공개로 할지, 팀 공유로 할지? | [OPTION A] private / [OPTION B] team-like shared [TBD] | 사업 |
| G005 | 관리자 회의 열람 범위 | H | 관리자가 모든 회의 내용을 열람 가능해야 하는지? | [OPTION A] 전체 열람 / [OPTION B] 제한적 열람 | 운영 |
| G006 | 외부 STT/LLM 단일 공급자 의존성 | M | OpenAI 단일 연동으로 갈지, 대체 공급자 구조를 고려할지? | [OPTION A] 단일 공급자 / [OPTION B] 추후 교체 가능 구조 | 개발 |
| G007 | 요약 생성 시 민감정보 마스킹 | H | LLM 전송 전에 마스킹을 적용할지? | [OPTION A] 원문 전송 / [OPTION B] 사전 마스킹 | 법무 |
| G008 | 삭제 요청 처리 방식 | M | 사용자 삭제 요청을 자동 처리할지, 관리자 승인형으로 갈지? | [OPTION A] 자동 / [OPTION B] 관리자 승인 | 운영 |
| G009 | 알림 채널 범위 | L | MVP에서 이메일만 제공할지, 메신저 채널도 포함할지? | [OPTION A] 이메일 / [OPTION B] 이메일+추가 채널 | 사업 |
| G010 | 전사문 확정 개념 도입 여부 | M | 전사문을 편집 후 확정 상태로 둘지, 항상 수정 가능하게 둘지? | [OPTION A] 확정 상태 사용 / [OPTION B] 상시 수정 가능 | PM |
| G011 | 검색 인덱싱 범위 | M | 전사문만 검색할지, 요약/액션아이템까지 포함할지? | [OPTION A] 전사문만 / [OPTION B] 전체 검색 | 개발 |
| G012 | 계정 삭제 후 복구 가능 기간 | M | 삭제 요청 후 복구 유예를 둘지? | [OPTION A] 유예 있음 / [OPTION B] 즉시 파기 프로세스 | 법무 |
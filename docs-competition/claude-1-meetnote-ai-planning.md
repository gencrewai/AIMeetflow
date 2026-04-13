# MeetNote AI — 서비스 기획 문서

> **gencrew Product Suite** | 버전 0.1 | 작성일 2026-04-11

---

## 목차

1. [서비스 개요 & 목표](#1-서비스-개요--목표)
2. [사용자 시나리오 & 페르소나](#2-사용자-시나리오--페르소나)
3. [기술 아키텍처](#3-기술-아키텍처)
4. [화면 정의 & UX 흐름](#4-화면-정의--ux-흐름)
5. [API 명세 & 데이터 모델](#5-api-명세--데이터-모델)
6. [비용 구조 & 수익 모델](#6-비용-구조--수익-모델)
7. [로드맵](#7-로드맵)

---

## 1. 서비스 개요 & 목표

### 1.1 서비스 한 줄 정의

> **"회의를 녹음하면, AI가 화자별 대화를 분리하고 구조화된 회의록을 자동 생성하는 서비스"**

### 1.2 핵심 문제 정의

| 문제 | 현재 상황 | 우리 해결책 |
|------|-----------|------------|
| 회의록 작성 비용 | 참석자 중 1명이 수기 작성, 30분~1시간 소요 | 녹음 후 자동 생성, 3분 내 완료 |
| 화자 구분 불가 | 대부분의 STT 툴이 단순 텍스트만 출력 | Whisper + Diarization으로 화자별 구분 |
| 비정형 내용 | 원문 그대로 저장, 핵심 파악 어려움 | LLM 기반 구조화 (요약, 액션아이템, 결정사항) |
| 데이터 보안 | 클라우드 업로드 거부하는 기업 다수 | On-premise 배포 옵션 제공 |

### 1.3 서비스 목표

**Phase 1 (MVP, ~3개월)**
- Whisper 기반 STT + 화자 분리(diarization) 파이프라인 구축
- LLM 회의록 자동 정리 (요약 / 결정사항 / 액션아이템)
- gencrew 계정 연동 (AX Studio 싱글사인온)
- 웹 업로드 & 스트리밍 결과 확인 UI

**Phase 2 (~6개월)**
- 실시간 녹음 (브라우저 마이크 → WebSocket 스트리밍 STT)
- Slack / Notion / Jira 내보내기 연동
- 화자 프로필 등록 (음성 임베딩 기반 이름 매핑)

**Phase 3 (~12개월)**
- On-premise 배포 (Docker / K8s 패키지)
- 폐쇄망 기업 대응 (Ollama + Whisper 로컬 모델)
- 멀티 언어 지원 (한/영/일)

### 1.4 포지셔닝

```
                    ↑ AI 구조화 품질
                    │
    [MeetNote AI]   │   [Fireflies.ai]
    gencrew 생태계  │   글로벌 SaaS
    On-prem 지원    │
────────────────────┼────────────────── → 화자 분리 정확도
    [Clova Note]    │   [Otter.ai]
    한국어 특화     │   영어 특화
                    │
```

**차별점**: gencrew Guard/AX Studio와 연계된 **기업 AI 거버넌스 생태계** 내 회의록 서비스
→ 단순 STT 툴이 아닌, 회의 데이터를 조직의 AI 컨텍스트로 활용하는 파이프라인

---

## 2. 사용자 시나리오 & 페르소나

### 2.1 주요 페르소나

**페르소나 A — 팀 리더 (기본 사용자)**
- 직책: 개발팀장 / 기획팀장
- 니즈: 회의 후 빠르게 회의록 팀에 공유, 액션아이템 추적
- 사용 패턴: 회의 종료 후 파일 업로드 → 5분 내 확인 → Slack 공유

**페르소나 B — 기업 IT 담당자 (구매 결정자)**
- 직책: CTO / IT 인프라 담당
- 니즈: 내부 데이터 외부 유출 방지, 온프레미스 배포
- 사용 패턴: 계약 후 Docker 이미지 수령 → 내부망 설치

### 2.2 핵심 사용 시나리오

```
[회의 종료]
    ↓
[녹음 파일 업로드 or 실시간 녹음 종료]
    ↓
[처리 상태 스트리밍 표시]
 ├─ STT 변환 중...
 ├─ 화자 분리 중...
 └─ 회의록 생성 중...
    ↓
[결과 화면]
 ├─ 화자별 대화 타임라인
 ├─ 회의 요약 (3~5줄)
 ├─ 결정사항 목록
 ├─ 액션아이템 (담당자 + 기한 추정)
 └─ 내보내기 (Markdown / PDF / Notion / Slack)
```

---

## 3. 기술 아키텍처

### 3.1 전체 시스템 구성

```
┌─────────────────────────────────────────────────────────┐
│                     Client (Browser)                     │
│  ┌──────────────┐  ┌─────────────────────────────────┐  │
│  │  파일 업로드  │  │  실시간 녹음 (MediaRecorder API) │  │
│  └──────┬───────┘  └──────────────┬──────────────────┘  │
└─────────┼────────────────────────┼────────────────────┘
          │ REST (multipart)        │ WebSocket
          ▼                         ▼
┌─────────────────────────────────────────────────────────┐
│                    API Gateway (FastAPI)                  │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────┐  │
│  │  Auth / JWT │  │  Rate Limit  │  │  File Storage  │  │
│  └─────────────┘  └──────────────┘  └────────────────┘  │
└───────────────────────────┬─────────────────────────────┘
                            │
              ┌─────────────┼─────────────┐
              ▼             ▼             ▼
┌─────────────────┐ ┌──────────────┐ ┌──────────────────┐
│  STT Worker     │ │  Diarization │ │  LLM Worker      │
│  (Whisper API   │ │  Worker      │ │  (Claude / GPT)  │
│  or local)      │ │  (pyannote   │ │                  │
│                 │ │  .audio)     │ │  - 회의 요약      │
│  ─ 청크 분할    │ │              │ │  - 결정사항 추출  │
│  ─ 병렬 처리    │ │  ─ 화자 수   │ │  - 액션아이템    │
│  ─ 타임스탬프   │ │    자동 감지  │ │    추출          │
└────────┬────────┘ └──────┬───────┘ └────────┬─────────┘
         └────────────────▼──────────────────┘
                          │
                 ┌────────▼────────┐
                 │  Result Merger  │
                 │  (화자 + 텍스트 │
                 │   + 타임스탬프  │
                 │   정합)         │
                 └────────┬────────┘
                          │
              ┌───────────┼───────────┐
              ▼           ▼           ▼
        ┌──────────┐ ┌─────────┐ ┌─────────┐
        │ PostgreSQL│ │  Redis  │ │  S3 /   │
        │ (회의록  │ │ (스트림 │ │ MinIO   │
        │  메타)   │ │  캐시)  │ │ (파일)  │
        └──────────┘ └─────────┘ └─────────┘
```

### 3.2 STT 파이프라인 상세

```
Audio Input (mp3 / wav / m4a / webm)
    ↓
[Pre-processing]
  - ffmpeg: 모노 변환, 16kHz 리샘플링
  - 무음 구간 감지 (silero-vad)
  - 10분 단위 청크 분할 (병렬 처리용)
    ↓
[Whisper STT] ── 모델 선택 옵션
  ├─ Cloud: OpenAI Whisper API (whisper-1)
  └─ Local: faster-whisper (GPU / CPU)
  
  출력: [{start, end, text, language}]
    ↓
[Speaker Diarization] — pyannote.audio 3.x
  - 화자 수 자동 감지 (min:1, max:10)
  - 화자 임베딩 → 클러스터링
  
  출력: [{start, end, speaker_id}]
    ↓
[Alignment & Merge]
  - STT 세그먼트 + Diarization 구간 오버랩 매칭
  - 화자별 연속 발화 병합
  
  출력: [{speaker, start, end, text}]
```

### 3.3 LLM 회의록 생성 프롬프트 구조

```
System:
  당신은 전문 회의록 작성 AI입니다.
  화자별 대화를 분석하여 구조화된 회의록을 작성합니다.
  출력은 반드시 JSON 형식으로 반환합니다.

User:
  ## 회의 정보
  - 날짜: {date}
  - 참석자: {speakers}
  - 총 시간: {duration}

  ## 화자별 대화 내용
  {transcript_by_speaker}

  ## 요청사항
  다음 항목을 JSON으로 반환하세요:
  - summary: 회의 요약 (3~5줄)
  - decisions: 결정사항 배열 [{content, speaker}]
  - action_items: 액션아이템 배열 [{task, assignee, due_date_hint}]
  - keywords: 핵심 키워드 배열 (최대 10개)
  - agenda_topics: 논의 주제 배열 [{topic, duration_estimate}]
```

### 3.4 스트리밍 처리 방식

```
WebSocket 이벤트 구조:

{ type: "progress", stage: "stt",      percent: 30, message: "음성 변환 중..." }
{ type: "progress", stage: "diarize",  percent: 55, message: "화자 분리 중..." }
{ type: "progress", stage: "llm",      percent: 80, message: "회의록 생성 중..." }
{ type: "chunk",    data: { speaker: "화자1", text: "...", start: 12.3 } }
{ type: "complete", meeting_id: "uuid", result: { summary, decisions, ... } }
{ type: "error",    code: "STT_FAILED", message: "..." }
```

### 3.5 기술 스택

| 레이어 | 기술 |
|--------|------|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS |
| Backend | FastAPI (Python 3.12) |
| STT | OpenAI Whisper API / faster-whisper |
| Diarization | pyannote.audio 3.x |
| LLM | Claude 3.5 Sonnet / GPT-4o (설정 가능) |
| Queue | Celery + Redis |
| DB | PostgreSQL 16 + pgvector |
| Storage | AWS S3 / MinIO (온프레미스) |
| 배포 | Docker Compose / K8s Helm Chart |

---

## 4. 화면 정의 & UX 흐름

### 4.1 전체 페이지 구조

```
/                       → Landing Page
/app
  /dashboard            → 회의록 목록 & 통계
  /meetings
    /new                → 새 회의 업로드 / 실시간 녹음
    /[id]               → 회의록 상세 (편집 / 내보내기)
    /[id]/transcript    → 원문 타임라인 뷰
  /settings
    /speakers           → 화자 프로필 관리
    /integrations       → 외부 연동 (Slack / Notion)
    /team               → 팀 멤버 & 권한
```

### 4.2 화면 정의

---

#### P-01. 대시보드

**목적**: 최근 회의록 목록 확인, 빠른 새 회의 시작

| 영역 | 구성 요소 |
|------|-----------|
| 헤더 | [+ 새 회의] 버튼, 검색바, 알림 |
| 통계 카드 | 이번 달 회의 수 / 총 녹음 시간 / 처리된 액션아이템 |
| 회의록 목록 | 카드형 리스트 (제목, 날짜, 참석자, 요약 1줄, 상태 뱃지) |
| 처리 중 배너 | 현재 진행 중인 변환 작업 진행률 표시 |

**상태 뱃지 종류**
- `처리중` (파란색 spinner)
- `완료` (초록색)
- `실패` (빨간색 + 재시도 버튼)
- `초안` (회색 — 자동 생성 후 미검토)

---

#### P-02. 새 회의 업로드

**목적**: 파일 업로드 또는 실시간 녹음 시작

**탭 구조**
```
[파일 업로드] | [실시간 녹음]
```

**파일 업로드 탭**
```
┌─────────────────────────────────────────┐
│                                         │
│   🎙️ 오디오 파일을 드래그하거나         │
│      클릭하여 업로드하세요              │
│                                         │
│   지원 형식: mp3, wav, m4a, webm, mp4   │
│   최대 크기: 500MB (약 5시간)           │
│                                         │
└─────────────────────────────────────────┘

[회의 정보 입력]
- 회의 제목 (필수)
- 회의 날짜 (자동: 파일 생성일, 수동 변경 가능)
- 참석자 수 힌트 (선택 — diarization 정확도 향상)
- 언어 설정 (자동감지 / 한국어 / 영어)
- LLM 모델 선택 (Claude / GPT-4o)

[변환 시작] 버튼
```

**실시간 녹음 탭**
```
[녹음 시작] → 파형 애니메이션 표시 → [녹음 중지 & 변환]
- 경과 시간 표시
- 마이크 볼륨 시각화 (Web Audio API)
- 실시간 부분 STT 결과 스트림 표시 (임시)
```

---

#### P-03. 처리 상태 (스트리밍 뷰)

**목적**: 변환 진행 상황 실시간 표시, 사용자 이탈 방지

```
┌────────────────────────────────────────────┐
│  팀 주간 스프린트 회의 처리 중...           │
│                                            │
│  ████████████████░░░░░░░░  65%             │
│                                            │
│  ✅ 음성 파일 수신 완료 (47:23)            │
│  ✅ 음성 → 텍스트 변환 완료               │
│  🔄 화자 분리 중... (약 1분 소요)          │
│  ⏳ 회의록 생성 대기 중                    │
│                                            │
│  [백그라운드로 보내기]  [취소]             │
└────────────────────────────────────────────┘

// 아래에 부분 결과 실시간 스트리밍
화자1 (0:00): "오늘 스프린트 회고 시작하겠습니다..."
화자2 (0:15): "저번 주에 배포한 기능 관련해서..."
...
```

---

#### P-04. 회의록 상세 (메인 뷰)

**3-Panel 레이아웃**

```
┌──────────────┬──────────────────────┬──────────────┐
│  사이드바    │     메인 콘텐츠       │  패널 (우측) │
│              │                      │              │
│ 📋 요약      │  [회의 제목 편집]    │ ⚡ 액션아이템│
│ 🎯 결정사항  │  2026.04.11 | 47:23  │              │
│ ✅ 액션아이템│  참석자: 화자1,2,3   │ □ 기능 명세  │
│ 🏷 키워드    │                      │   작성 / 화자1│
│              │  ── 회의 요약 ──     │   기한: ~금  │
│ ── 이동 ──  │  [3~5줄 AI 요약]    │              │
│ [타임라인]   │                      │ □ API 문서   │
│ [원문]       │  ── 결정사항 ──      │   업데이트   │
│              │  • 다음 릴리즈 일정  │   / 화자2    │
│              │    4월 25일로 확정   │              │
│              │  • QA 담당: 화자3    │ [Jira 연동]  │
│              │                      │              │
│              │  ── 화자별 대화 ──   │              │
│              │  화자1 (0:00~2:30)   │              │
│              │    "내용..."         │              │
│              │  화자2 (2:31~4:15)   │              │
│              │    "내용..."         │              │
└──────────────┴──────────────────────┴──────────────┘
```

**편집 기능**
- 화자 이름 인라인 편집 (화자1 → "김모카")
- 텍스트 직접 수정 (STT 오류 교정)
- 액션아이템 체크 완료 처리
- AI 재생성 버튼 (요약 / 결정사항 개별 재생성)

**내보내기 옵션**
- Markdown 파일 다운로드
- PDF 다운로드
- Notion 페이지로 내보내기
- Slack 채널 공유
- 링크 복사 (팀원 공유용 읽기 전용 URL)

---

#### P-05. 원문 타임라인 뷰

**목적**: 오디오 재생과 연동하여 발화 구간 탐색

```
[00:00 ──────────────▶ 47:23]
[재생] [1x] [0.5x] [1.5x] [2x]

화자1 ████░░░░░░░░░░░░░░░░░░░░░░░░░
화자2 ░░░░████░░░░░░░░████░░░░░░░░░
화자3 ░░░░░░░░░████░░░░░░░░░░░░████

↓ 타임스탬프 클릭 → 해당 구간으로 점프

[0:00] 화자1: "오늘 스프린트 회고 시작하겠습니다..."
[0:15] 화자2: "저번 주에 배포한 기능 관련해서..."
[0:42] 화자3: "QA에서 발견된 버그가 3건입니다..."
```

---

### 4.3 UX 원칙

1. **스트리밍 퍼스트**: 결과를 기다리게 하지 않고 부분 결과를 즉시 표시
2. **편집 우선**: AI 결과는 "초안" — 사람이 언제든 편집 가능한 구조
3. **맥락 보존**: 요약과 원문을 항상 같이 볼 수 있는 구조
4. **공유 최적화**: 1클릭으로 팀 공유 가능한 링크 생성

---

## 5. API 명세 & 데이터 모델

### 5.1 REST API 명세

**Base URL**: `https://api.meetnote.gencrew.ai/v1`

---

#### 회의 업로드 & 처리

```
POST /meetings/upload
Content-Type: multipart/form-data

Request:
  file         : audio file (mp3/wav/m4a/webm)
  title        : string (optional, default: 파일명)
  language     : string (optional, default: "auto")
  speaker_hint : integer (optional, 1~10)
  llm_model    : string (optional, "claude" | "gpt4o")

Response 202:
{
  "meeting_id": "uuid",
  "status": "queued",
  "websocket_url": "wss://api.meetnote.gencrew.ai/ws/meetings/{id}"
}
```

```
POST /meetings/record/start
Content-Type: application/json

Request:
{
  "title": "string",
  "language": "ko"
}

Response 200:
{
  "meeting_id": "uuid",
  "websocket_url": "wss://..."
}
```

```
POST /meetings/record/{meeting_id}/stop
Response 200:
{
  "meeting_id": "uuid",
  "status": "processing"
}
```

---

#### 회의록 조회 & 편집

```
GET /meetings
Query: page, limit, status, date_from, date_to, keyword

Response 200:
{
  "total": 42,
  "items": [
    {
      "id": "uuid",
      "title": "팀 주간 스프린트 회의",
      "created_at": "2026-04-11T10:00:00Z",
      "duration_seconds": 2843,
      "status": "completed",
      "speaker_count": 3,
      "summary_preview": "스프린트 리뷰 및 다음 릴리즈 일정 확정..."
    }
  ]
}
```

```
GET /meetings/{id}
Response 200:
{
  "id": "uuid",
  "title": "string",
  "status": "completed",
  "created_at": "ISO8601",
  "duration_seconds": 2843,
  "audio_url": "https://...",
  "speakers": [
    { "id": "spk_0", "label": "화자1", "name": null, "talk_ratio": 0.45 }
  ],
  "transcript": [
    { "speaker_id": "spk_0", "start": 0.0, "end": 12.3, "text": "..." }
  ],
  "summary": "string",
  "decisions": [
    { "id": "uuid", "content": "string", "speaker_id": "spk_0" }
  ],
  "action_items": [
    {
      "id": "uuid",
      "task": "string",
      "assignee_speaker_id": "spk_1",
      "due_date_hint": "string",
      "completed": false
    }
  ],
  "keywords": ["string"]
}
```

```
PATCH /meetings/{id}
Body: { "title": "string" }

PATCH /meetings/{id}/speakers/{speaker_id}
Body: { "name": "김모카" }

PATCH /meetings/{id}/transcript/{segment_id}
Body: { "text": "수정된 텍스트" }

PATCH /meetings/{id}/action_items/{item_id}
Body: { "completed": true, "assignee_name": "string" }
```

---

#### 내보내기

```
GET /meetings/{id}/export?format=markdown
GET /meetings/{id}/export?format=pdf

POST /meetings/{id}/export/notion
Body: { "page_id": "notion_page_id" }

POST /meetings/{id}/export/slack
Body: { "channel_id": "C0123456789", "mention_users": ["U0123"] }
```

---

#### WebSocket 이벤트 스펙

```
wss://api.meetnote.gencrew.ai/ws/meetings/{id}

서버 → 클라이언트 이벤트:

// 진행률
{ "type": "progress", "stage": "stt" | "diarize" | "llm", "percent": 0~100, "message": "string" }

// 부분 결과 (스트리밍)
{ "type": "transcript_chunk", "data": { "speaker_id": "spk_0", "start": 0.0, "end": 3.2, "text": "string" } }

// LLM 스트리밍 (SSE-over-WS)
{ "type": "llm_chunk", "field": "summary", "delta": "string" }

// 완료
{ "type": "complete", "meeting_id": "uuid" }

// 오류
{ "type": "error", "code": "string", "message": "string", "retryable": true }
```

---

### 5.2 데이터 모델 (ERD)

```sql
-- 사용자 (gencrew SSO 연동)
users
  id            UUID PK
  email         VARCHAR UNIQUE
  name          VARCHAR
  team_id       UUID FK
  plan          ENUM('free','lite','pro','max')
  created_at    TIMESTAMPTZ

-- 팀
teams
  id            UUID PK
  name          VARCHAR
  plan          ENUM('free','starter','business','enterprise')
  created_at    TIMESTAMPTZ

-- 회의
meetings
  id            UUID PK
  team_id       UUID FK → teams.id
  user_id       UUID FK → users.id
  title         VARCHAR
  status        ENUM('queued','stt','diarizing','llm','completed','failed')
  language      VARCHAR(10)
  duration_sec  INTEGER
  audio_path    VARCHAR          -- S3/MinIO 경로
  speaker_count INTEGER
  llm_model     VARCHAR
  created_at    TIMESTAMPTZ
  completed_at  TIMESTAMPTZ

-- 화자
speakers
  id            UUID PK
  meeting_id    UUID FK → meetings.id
  speaker_key   VARCHAR          -- "spk_0", "spk_1"
  name          VARCHAR          -- 사용자가 지정한 이름
  talk_seconds  INTEGER
  talk_ratio    FLOAT
  embedding     VECTOR(256)      -- pgvector (화자 재인식용)

-- 발화 세그먼트 (원문)
transcript_segments
  id            UUID PK
  meeting_id    UUID FK
  speaker_id    UUID FK → speakers.id
  start_sec     FLOAT
  end_sec       FLOAT
  text          TEXT
  confidence    FLOAT
  edited        BOOLEAN DEFAULT false
  seq           INTEGER          -- 정렬 순서

-- 회의록 (LLM 결과)
meeting_notes
  id            UUID PK
  meeting_id    UUID FK UNIQUE
  summary       TEXT
  keywords      TEXT[]
  raw_llm_output JSONB
  created_at    TIMESTAMPTZ

-- 결정사항
decisions
  id            UUID PK
  meeting_id    UUID FK
  speaker_id    UUID FK
  content       TEXT
  seq           INTEGER

-- 액션아이템
action_items
  id            UUID PK
  meeting_id    UUID FK
  speaker_id    UUID FK          -- 발언한 화자
  task          TEXT
  assignee_name VARCHAR          -- LLM 추정 or 사용자 지정
  due_date_hint VARCHAR          -- "이번 주 금요일" 등 자연어
  completed     BOOLEAN DEFAULT false
  completed_at  TIMESTAMPTZ

-- 내보내기 로그
export_logs
  id            UUID PK
  meeting_id    UUID FK
  format        VARCHAR          -- "markdown","pdf","notion","slack"
  destination   VARCHAR          -- 채널ID, 페이지ID 등
  created_at    TIMESTAMPTZ
```

---

## 6. 비용 구조 & 수익 모델

### 6.1 단위 처리 비용 분석

**가정**: 1시간 회의 1건 처리 기준

| 항목 | 서비스 | 단가 | 1시간 비용 |
|------|--------|------|-----------|
| STT | OpenAI Whisper API | $0.006/분 | $0.36 |
| Diarization | pyannote.audio (self-hosted) | 서버 비용만 | ~$0.05 |
| LLM (회의록 생성) | Claude 3.5 Sonnet | ~$0.003/1K tokens (input 40K 추정) | ~$0.18 |
| 스토리지 | S3 (1시간 MP3 ~50MB) | $0.023/GB/월 | ~$0.001/월 |
| 서버 (API/Worker) | t3.medium 기준 분담 | - | ~$0.05 |
| **합계** | | | **~$0.64/건** |

> ⚠️ **로컬 Whisper 사용 시**: STT 비용 $0 (GPU 서버 고정 비용으로 전환), 1시간 비용 ~$0.28로 감소

### 6.2 요금제 설계

| 플랜 | 월 요금 | 포함 회의 | 초과 단가 | 대상 |
|------|---------|-----------|-----------|------|
| **Free** | $0 | 3건 / 월 (각 30분 이하) | - | 체험 |
| **Starter** | $19 | 20건 / 월 | $1.5/건 | 개인 / 소규모팀 |
| **Business** | $79 | 100건 / 월 | $1.0/건 | 중소기업 팀 |
| **Enterprise** | 협의 | 무제한 | - | 대기업 / 온프레미스 |

**gencrew AX Studio 번들 할인**
- AX Studio Pro ($19) + MeetNote Starter → **$29** (번들가, 개별 합산 $38 대비 24% 할인)
- 번들 전략: gencrew 생태계 내 Lock-in 강화

### 6.3 수익 시뮬레이션

| 구간 | 고객 수 | 평균 MRR/계정 | MRR | 마진 |
|------|---------|---------------|-----|------|
| 초기 (6개월) | 50 계정 | $30 | $1,500 | ~50% |
| 성장 (12개월) | 300 계정 | $45 | $13,500 | ~60% |
| 안정 (24개월) | 1,000 계정 | $55 | $55,000 | ~65% |

> **💡 마진 개선 레버**
> - 로컬 Whisper 전환 → STT 비용 절반
> - 배치 처리 최적화 → LLM 토큰 압축
> - Enterprise 온프레미스 → 초기 라이선스 + 연간 유지보수 수익

### 6.4 ⚠️ 비즈니스 리스크 평가

| 리스크 | 수준 | 대응 |
|--------|------|------|
| OpenAI Whisper API 가격 인상 | 중 | 로컬 Whisper 이중화 |
| 클로바노트 / 타 서비스 무료화 공세 | 중~고 | gencrew 생태계 연동 가치로 차별화 |
| 기업 데이터 보안 우려 (업로드 거부) | 고 | 온프레미스 패키지 우선 개발 |
| LLM 환각 (잘못된 결정사항 추출) | 중 | "AI 초안" 명시 + 편집 UI 필수화 |
| pyannote 라이선스 비용 | 저~중 | 상업 라이선스 확인 필요 ($해당 플랜 검토) |

---

## 7. 로드맵

```
2026 Q2 (4~6월)          MVP
├─ Whisper STT 파이프라인
├─ pyannote diarization 연동
├─ LLM 회의록 생성
├─ 파일 업로드 UI (Next.js)
├─ WebSocket 스트리밍
└─ gencrew 계정 SSO 연동

2026 Q3 (7~9월)          Growth
├─ 실시간 녹음 (브라우저)
├─ Slack / Notion 내보내기
├─ 화자 프로필 등록
├─ 모바일 웹 최적화
└─ 유료 플랜 Billing (Lemon Squeezy)

2026 Q4 (10~12월)        Enterprise
├─ 온프레미스 Docker 패키지
├─ Ollama + 로컬 Whisper 지원
├─ 멀티 언어 (한/영/일)
├─ Jira / Confluence 연동
└─ 관리자 대시보드 (팀 통계)

2027 Q1~                 AI 고도화
├─ 화자 재인식 (임베딩 기반)
├─ 회의 패턴 분석 (팀 인사이트)
└─ AI 어시스턴트 (회의록 Q&A)
```

---

*문서 버전: v0.1 | 작성: gencrew | 최종 수정: 2026-04-11*
*본 문서는 MeetNote AI 서비스 기획 초안으로, 개발 진행에 따라 업데이트됩니다.*

📄 AI 회의 자동 기록 & 정리 서비스 PRD
1. 서비스 요약

서비스명 (가칭)
AI Meeting Recorder & Insight Engine

한 줄 정의
회의 음성을 실시간으로 텍스트화하고, 화자별 대화를 구조화하여
자동으로 “의사결정 중심 회의록”을 생성하는 서비스

2. 핵심 문제 정의

현재 회의의 문제:

기록이 누락됨 (메모 의존)
화자 구분이 안됨
핵심 액션/결정사항 정리가 안됨
회의 후 재정리 비용 발생
회의가 데이터로 남지 않음

👉 해결 방향:

음성 → 텍스트 → 화자 분리 → 구조화 → 요약 → 액션 추출
3. 용어 정의 (5개)
용어	정의
Session	하나의 회의 단위
Segment	일정 시간 단위 음성 chunk
Speaker	화자 (사용자 or AI 추정)
Transcript	원본 텍스트 변환 데이터
Insight	요약/결정/액션 추출 결과
4. In / Out Scope
✅ In Scope
실시간 음성 녹음
Whisper 기반 STT
화자 분리 (Speaker Diarization)
실시간 스트리밍 텍스트 출력
회의 요약 생성
액션 아이템 추출
❌ Out Scope
영상 처리
음성 감정 분석 (추후 확장)
다국어 자동 번역 (추후)
회의 예약 시스템
5. 사용자 / 권한 (ROLE × ACTION)
ROLE	권한
Host	회의 생성, 녹음 시작/종료
Participant	회의 참여
Viewer	회의록 조회
Admin	데이터 관리
6. 사용자 플로우 + 상태 전이
[Idle]
  ↓
회의 생성
  ↓
[Recording]
  ↓ (실시간 스트리밍)
[Transcribing]
  ↓
[Processing]
  ↓
[Completed]
상세 흐름
회의 시작
음성 수집 (WebRTC / 마이크)
스트리밍 전송
Whisper STT 처리
화자 분리
실시간 UI 반영
종료 후 LLM 요약
결과 저장
7. 시스템 아키텍처 (핵심)
Client (Web / App)
   ↓
Audio Stream (WebRTC / WebSocket)
   ↓
STT Server
   ├─ Whisper (Streaming)
   ├─ Chunk Processing
   ↓
Diarization Service
   ↓
Message Queue
   ↓
LLM Processing
   ├─ 요약
   ├─ 액션 추출
   ├─ 의사결정 추출
   ↓
Storage (DB)
   ↓
UI Rendering
8. 핵심 기능 정의
8.1 실시간 음성 → 텍스트
입력: 음성 스트림
출력: timestamp 포함 텍스트
[00:01:12] Speaker A: 이번 스프린트 일정...
8.2 화자 분리 (Diarization)

방법:

Voice embedding 기반 clustering
or API (pyannote / AssemblyAI 등)

출력:

Speaker A
Speaker B
Speaker C

[백엔드정의] 정확도 기준 필요

8.3 실시간 스트리밍 UI

UI 구조:

[좌측] 참여자
[중앙] 실시간 transcript
[우측] AI 요약 진행 상태
8.4 회의 요약 생성 (LLM)

입력:

전체 transcript

출력 구조:

1. 회의 요약
2. 주요 논의 사항
3. 결정 사항
4. Action Items
5. 이슈 / 리스크
8.5 액션 아이템 추출

예시:

- 김철수: 로그인 버그 수정 (Due: TBD)
- 이영희: API 명세 작성

[정책]

담당자 추출 실패 시 "Unassigned" 처리
9. 데이터 구조
Transcript
필드	타입	설명
id	string	고유 ID
session_id	string	회의 ID
speaker	string	화자
text	string	내용
timestamp	number	시간
Summary
필드	타입
summary	text
decisions	text
actions	json
risks	text
10. 정책 / 예외
STT 실패 시
→ "[인식불가]" 처리
화자 인식 실패
→ "Speaker Unknown"
긴 회의 (1시간 이상)
→ Chunk 단위 요약 후 Merge
민감 정보
→ [법무검토] 저장 정책 필요
11. 에러 코드 (예시 5개)
코드	설명
STT_001	음성 입력 없음
STT_002	변환 실패
DIA_001	화자 분리 실패
LLM_001	요약 실패
STREAM_001	스트리밍 연결 오류
12. QA 테스트 케이스 (5개 이상)
정상 회의 녹음 → 텍스트 변환 성공
화자 2명 이상 → 분리 정확도 확인
네트워크 끊김 → 복구 테스트
긴 회의 → chunk 처리 정상 여부
욕설/잡음 포함 → 필터링 여부
13. 기술 스택 제안
STT
OpenAI Whisper (or Whisper.cpp)
Diarization
pyannote.audio
AssemblyAI
Streaming
WebSocket
WebRTC
LLM
OpenAI GPT
Backend
Node.js / Python (FastAPI)
14. 차별화 포인트 (중요)

단순 STT 서비스 아님

👉 핵심은:

"회의 내용을 데이터로 구조화"
액션 중심 회의록
의사결정 로그 축적
팀 생산성 데이터화
15. 확장 방향
Jira / Notion 자동 연동
Slack / Telegram 알림
회의 KPI 분석
개인별 업무 기여도 추적
AI 회의 코치 (발언 비율 분석)
# SESSION.md — meetflow

---HANDOFF---
date: 2026-04-10
branch: feature/260408-s5-web-meeting-detail
agent: claude-sonnet-4-6
status: partial
done:
  - feat(s5): OpenAI Realtime API WS proxy (commit 1489897)
  - fix(realtime): security findings — ownership check, key log, conn limit (commit c492786)
  - feat(realtime-ux): waveform + connecting/sessionReady/volume state (commit 5cb1535)
  - E2E 검증: binary frame → text frame 버그 수정 (e2e-tester agent)
  - S7 계획 수립 완료 (planner agent): 화자 분리 + 회의록 기능 전체 설계
  - Phase B 완료 (commit e6e9b92): OpenAI LLM 어댑터 + silence diarization + summarize pipeline
  - Phase C 완료 (commit c6eb289): GET /meetings/:id/summary + GET /meetings/:id/speakers 엔드포인트, transcript에 speaker_label 추가
next:
  - web: 전사 세그먼트 화자 배지 표시 (speaker_label 활용)
  - web: 회의록 섹션 UI (summary + decisions + actionItems)
blocked:
  - DB migration 미실행: Human must run `pnpm --filter @meetflow/api exec prisma migrate dev --name add_meeting_summary` then `prisma generate`
files_touched:
  - apps/api/src/modules/transcripts/transcripts.repository.ts (speaker include 추가)
  - apps/api/src/modules/meetings/meetings.service.ts (getSummary, getSpeakers 추가; speaker_label 추가)
  - apps/api/src/modules/meetings/meetings.controller.ts (GET :id/summary, GET :id/speakers 추가)
  - apps/web/src/lib/api.ts (getSummary, getSpeakers 클라이언트 추가; TranscriptSegment.speaker_label 추가)
verify_cmd: pnpm -r typecheck && pnpm smoke
first_action: "web: MeetingDetail 페이지에 화자 배지 + 회의록 섹션 UI 추가 (Phase D)"
handoff_provenance: agent

## S7 계획 요약 (planner agent 결과)

### 기술 선택
- 화자 분리: 침묵 기반 자동 분리 (Whisper timestamp 활용, 500ms 기준)
- LLM 요약: GPT-4o-mini (기존 OPENAI_API_KEY 재사용)

### 변경 파일 (16개)
Phase A: schema.prisma, shared-types
Phase B: worker diarize/summarize adapter + service 구현
Phase C: API summary/speakers 엔드포인트
Phase D: Web UI 화자 배지 + 회의록 섹션

### 신규 환경변수
DIARIZE_PROVIDER=stub|whisper-silence
LLM_PROVIDER=stub|openai
OPENAI_MODEL=gpt-4o-mini
---END---

// FIXME(S2): replace with the real LLM adapter (OpenAI / Anthropic / Vertex)
// selected via LLM_PROVIDER env var. Must continue to assume callers have
// already passed text through PiiSanitizerService.sanitize().

import { Injectable, Logger } from '@nestjs/common';
import type { LlmAdapter, LlmSummary } from './llm.adapter';

@Injectable()
export class StubLlmAdapter implements LlmAdapter {
  private readonly logger = new Logger(StubLlmAdapter.name);

  async summarize(text: string, language?: string): Promise<LlmSummary> {
    this.logger.log(`stub LLM summarize — sanitized input length=${text.length} lang=${language ?? 'ko'}`);

    if (language === 'en') {
      return {
        shortSummary: 'MVP final review kickoff meeting. Overall progress at 90%. Core features verified. E2E test coverage and deployment docs remain as blockers.',
        summary:
          '### Meeting Purpose\n- MVP final review kickoff\n\n' +
          '### Current Project Status\n- Overall completion approximately 90%\n- 17 PRs merged\n- 10+ commits this week\n\n' +
          '### Completed Key Features\n- User registration and login\n- Meeting creation\n- Recording and file upload\n- Real-time and batch transcription\n- AI summarization\n- Share links\n- Search\n- Admin dashboard\n\n' +
          '### Remaining Work & Risks\n- E2E test coverage insufficient\n- Deployment documentation not written (planned this week but incomplete)\n- PII masking: feature works but awaiting legal team response\n\n' +
          '### Next Steps\n- Complete deployment documentation\n- Finalize runtime STT model switching',
        decisions: ['MVP core features confirmed nearly complete', 'Add runtime-switchable STT model feature flag'],
        actionItems: ['- [ ] [Dev Kim] Enhance E2E tests (due: 2026-04-20)', '- [ ] [PM Park] Write deployment docs (due: 2026-04-18)', '- [ ] [Dev Lee] Follow up on PII masking legal response'],
      };
    }

    return {
      shortSummary: '미트플로 MVP 최종 점검 킥오프 회의. 전체 진행률 약 90%. 핵심 기능 정상 작동 확인. E2E 테스트 커버리지와 배포 문서가 남은 블로커.',
      summary:
        '### 회의 목적\n- 미트플로 MVP 최종 점검 킥오프\n\n' +
        '### 현재 프로젝트 진행 상황\n- 전체 완성도 약 90% 수준\n- PR 17개 머지 완료\n- 이번 주 커밋 10개 이상 진행\n\n' +
        '### 완료된 핵심 기능\n- 회원 가입 및 로그인\n- 회의 만들기\n- 녹음 및 파일 업로드\n- 실시간 및 배치 전사\n- AI 요약\n- 공유 링크\n- 검색 기능\n- 어드민 대시보드\n\n' +
        '### 남은 작업 및 리스크\n- E2E 테스트 커버리지 부족\n- 배포 문서 미작성 (이번 주 예정이었으나 미완료)\n- PII 마스킹: 기능 작동하나 법무팀 답변 대기 중\n\n' +
        '### 다음 단계\n- 배포 문서 작성 완료\n- 실시간 전사 모델 런타임 전환 마무리',
      decisions: ['미트플로 MVP 핵심 기능 거의 완료 확인', '실시간 전사 모델 런타임 전환 피처 플래그 추가'],
      actionItems: ['- [ ] [김개발] E2E 테스트 보강 (기한: 2026-04-20)', '- [ ] [박기획] 배포 문서 작성 (기한: 2026-04-18)', '- [ ] [이개발] PII 마스킹 법무팀 답변 확인'],
    };
  }
}

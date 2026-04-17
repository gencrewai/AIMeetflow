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
        summary:
          '### Meeting Purpose\n- MVP final review kickoff\n\n' +
          '### Key Discussion\n- Current progress sharing and remaining tasks review\n- Deployment timeline discussion\n\n' +
          '### Progress\n- Overall progress approximately 90%\n- Core functionality verified\n\n' +
          '### Issues & Risks\n- E2E test coverage insufficient\n- Deployment documentation not written\n\n' +
          '### Next Steps\n- Complete deployment documentation by end of this week',
        decisions: ['Proceed with MVP final review', 'Deployment schedule confirmed for this week'],
        actionItems: ['[Dev Kim] Enhance E2E tests (due: 2026-04-20)', '[PM Park] Write deployment docs (due: 2026-04-18)'],
      };
    }

    return {
      summary:
        '### 회의 목적\n- 프로젝트 MVP 최종 점검 킥오프\n\n' +
        '### 핵심 논의\n- 현재 진행 상황 공유 및 남은 작업 확인\n- 배포 일정 논의\n\n' +
        '### 진행 상황\n- 전체 진행률 약 90%\n- 핵심 기능 정상 작동 확인\n\n' +
        '### 이슈 및 리스크\n- E2E 테스트 커버리지 부족\n- 배포 문서 미작성\n\n' +
        '### 다음 단계\n- 이번 주 내 배포 문서 작성 완료 예정',
      decisions: ['MVP 최종 점검 진행 결정', '배포 일정 이번 주 확정'],
      actionItems: ['[김개발] E2E 테스트 보강 (기한: 2026-04-20)', '[박기획] 배포 문서 작성 (기한: 2026-04-18)'],
    };
  }
}

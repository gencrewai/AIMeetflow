// LLM-INPUT-BARRIER: text passed to this adapter must already have been
// sanitized by PiiSanitizerService.sanitize() in SummarizeService.
// This adapter does NOT sanitize — it trusts the single choke-point upstream.

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import type { LlmAdapter, LlmSummary } from './llm.adapter';

const SYSTEM_PROMPT_KO = `당신은 전문 회의록 작성 AI입니다.
주어진 회의 전사 텍스트를 분석하여 **구조화된 회의록**을 작성하세요.
다음 JSON 형식으로만 응답하세요:

{
  "summary": "(아래 형식의 마크다운 텍스트)",
  "decisions": ["결정 사항 1", "결정 사항 2"],
  "action_items": ["[담당자] 액션 아이템 내용 (기한: YYYY-MM-DD)", "..."]
}

## summary 필드 작성 규칙

summary 필드에는 아래 섹션들을 **마크다운 형식**으로 작성하세요.
해당 내용이 없는 섹션은 생략합니다.

### 회의 목적
- 이 회의가 왜 열렸는지 1-2문장으로 작성

### 핵심 논의
- 회의에서 다뤄진 주요 주제별로 소제목과 논의 내용을 정리
- 각 주제에 대해 누가 어떤 의견을 냈는지, 어떤 결론에 도달했는지 포함
- 단순 나열이 아니라 맥락과 이유를 포함

### 진행 상황
- 프로젝트/작업의 현재 진행률이나 완료된 사항
- 구체적 수치가 언급되었으면 포함 (예: "17개 PR 머지 완료, 진행률 90%")

### 이슈 및 리스크
- 현재 문제점, 우려사항, 블로커
- 각 이슈의 심각도나 영향도가 언급되었으면 포함

### 다음 단계
- 향후 일정, 다음 회의 예정, 마일스톤 등

## 기타 규칙
- 반드시 한국어로 작성하세요.
- JSON 외의 텍스트는 포함하지 마세요.
- decisions는 회의에서 **합의되거나 확정된** 결정 사항 목록입니다. 단순 논의는 포함하지 마세요.
- action_items는 후속 작업 목록입니다. 가능하면 [담당자]와 (기한)을 포함하세요.
- 전사 텍스트에서 명시적으로 언급된 내용만 작성하세요. 추측하지 마세요.`;

const SYSTEM_PROMPT_EN = `You are a professional meeting minutes AI.
Analyze the given meeting transcript and produce **structured meeting minutes**.
Respond ONLY with the following JSON format:

{
  "summary": "(markdown text following the format below)",
  "decisions": ["Decision 1", "Decision 2"],
  "action_items": ["[Owner] Action item description (due: YYYY-MM-DD)", "..."]
}

## summary field rules

Write the summary field using these **markdown sections**.
Omit any section that has no relevant content.

### Meeting Purpose
- Why this meeting was held, in 1-2 sentences

### Key Discussion
- Organize by topic with sub-headings and discussion details
- Include who said what and what conclusions were reached
- Provide context and reasoning, not just bullet lists

### Progress
- Current progress, completed milestones
- Include specific numbers if mentioned (e.g., "17 PRs merged, 90% complete")

### Issues & Risks
- Current problems, concerns, blockers
- Include severity or impact if mentioned

### Next Steps
- Upcoming schedule, next meetings, milestones

## Additional rules
- Write in English.
- Do not include any text outside the JSON.
- Technical terms, code names, and proper nouns should remain in their original language.
- decisions must be items that were **agreed upon or finalized** in the meeting. Do not include mere discussions.
- action_items are follow-up tasks. Include [owner] and (due date) when possible.
- Only write about content explicitly mentioned in the transcript. Do not speculate.`;

function getSystemPrompt(language?: string): string {
  return language === 'en' ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT_KO;
}

function getUserPrompt(language?: string): string {
  return language === 'en'
    ? 'Please summarize the following meeting transcript:\n\n'
    : '다음 회의 전사 내용을 요약해 주세요:\n\n';
}

interface OpenAiJsonResponse {
  summary?: string;
  decisions?: unknown[];
  action_items?: unknown[];
}

@Injectable()
export class OpenAiLlmAdapter implements LlmAdapter {
  private readonly logger = new Logger(OpenAiLlmAdapter.name);
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error(
        'OPENAI_API_KEY is not set. Required when LLM_PROVIDER=openai.',
      );
    }
    this.model = this.config.get<string>('OPENAI_MODEL') ?? 'gpt-4o-mini';
    this.client = new OpenAI({ apiKey });
  }

  async summarize(text: string, language?: string): Promise<LlmSummary> {
    this.logger.log(
      `openai summarize — model=${this.model} lang=${language ?? 'ko'} inputLength=${text.length}`,
    );

    const response = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: getSystemPrompt(language) },
        { role: 'user', content: `${getUserPrompt(language)}${text}` },
      ],
      temperature: 0.3,
    });

    const raw = response.choices[0]?.message?.content ?? '{}';
    let parsed: OpenAiJsonResponse;
    try {
      parsed = JSON.parse(raw) as OpenAiJsonResponse;
    } catch {
      this.logger.error(`OpenAI returned non-JSON response: ${raw}`);
      throw new Error('OpenAI response was not valid JSON');
    }

    const toStringArray = (value: unknown): string[] => {
      if (!Array.isArray(value)) return [];
      return value.filter((item): item is string => typeof item === 'string');
    };

    return {
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      decisions: toStringArray(parsed.decisions),
      actionItems: toStringArray(parsed.action_items),
    };
  }
}

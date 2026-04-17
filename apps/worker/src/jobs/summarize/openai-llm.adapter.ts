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
  "short_summary": "회의 전체를 3~5문장으로 요약한 텍스트",
  "summary": "(아래 형식의 마크다운 텍스트)",
  "decisions": ["결정 사항 1", "결정 사항 2"],
  "action_items": ["- [ ] 액션 아이템 1", "- [ ] 액션 아이템 2"]
}

## short_summary 필드 작성 규칙
- 회의의 핵심 내용을 3~5문장의 평문으로 간결하게 요약
- 사이드바에 표시되는 요약이므로 짧고 핵심적으로

## summary 필드 작성 규칙

summary 필드에는 아래 섹션들을 **마크다운 형식**으로 작성하세요.
해당 내용이 없는 섹션은 생략합니다.

**핵심: 서술형 문장이 아닌 간결한 bullet 리스트로 작성하세요.**
각 bullet은 1줄로, 핵심만 담아야 합니다. 설명이 필요하면 하위 bullet을 사용하세요.

### 회의 목적
- 이 회의가 왜 열렸는지 1줄로 작성

### 현재 프로젝트 진행 상황
- 진행률, 완료된 수치, 현재 상태를 bullet으로 나열
- 예: "전체 완성도 약 90% 수준"
- 예: "PR 17개 머지 완료"

### 완료된 핵심 기능
- 완료된 기능을 한 줄씩 나열
- 예: "회원 가입 및 로그인"
- 예: "실시간 및 배치 전사"

### 남은 작업 및 리스크
- 미완료 항목, 블로커, 리스크를 bullet으로 나열
- 심각도나 상태를 괄호로 표시 (예: "(이번 주 예정이었으나 미완료)")

### 다음 단계
- 향후 일정, 다음 회의, 마일스톤을 bullet으로 나열

### 액션 아이템
- 별도 섹션으로 작성하지 마세요. action_items 필드에만 작성합니다.

## 기타 규칙
- 반드시 한국어로 작성하세요.
- 기술 용어, 코드명, 고유명사는 원어 그대로 유지하세요.
- JSON 외의 텍스트는 포함하지 마세요.
- **서술형 문장 금지**: "~하고 있습니다", "~되어 있습니다" 같은 서술형 대신 간결한 명사형/개조식으로 작성
- decisions는 회의에서 **합의되거나 확정된** 결정 사항 목록입니다.
- action_items는 체크박스 형식으로 작성: "- [ ] [담당자] 내용 (기한: YYYY-MM-DD)"
- 전사 텍스트에서 명시적으로 언급된 내용만 작성하세요. 추측하지 마세요.`;

const SYSTEM_PROMPT_EN = `You are a professional meeting minutes AI.
Analyze the given meeting transcript and produce **structured meeting minutes**.
Respond ONLY with the following JSON format:

{
  "short_summary": "A 3-5 sentence plain-text summary of the entire meeting",
  "summary": "(markdown text following the format below)",
  "decisions": ["Decision 1", "Decision 2"],
  "action_items": ["- [ ] Action item 1", "- [ ] Action item 2"]
}

## short_summary field rules
- Summarize the meeting in 3-5 plain-text sentences
- This appears in a sidebar, so keep it concise and essential

## summary field rules

Write the summary field using these **markdown sections**.
Omit any section that has no relevant content.

**Key: Write concise bullet lists, NOT prose paragraphs.**
Each bullet should be one line with just the key point. Use sub-bullets for details.

### Meeting Purpose
- One line describing why this meeting was held

### Current Project Status
- Progress, completed metrics, current state as bullets
- e.g., "Overall completion approximately 90%"
- e.g., "17 PRs merged"

### Completed Key Features
- List completed features, one per line
- e.g., "User registration and login"
- e.g., "Real-time and batch transcription"

### Remaining Work & Risks
- Incomplete items, blockers, and risks as bullets
- Include status in parentheses (e.g., "(planned for this week but incomplete)")

### Next Steps
- Upcoming schedule, next meetings, milestones as bullets

### Action Items
- Do NOT write action items here. Use the action_items field only.

## Additional rules
- Write in English.
- Technical terms, code names, and proper nouns should remain in their original language.
- Do not include any text outside the JSON.
- **No prose**: Use concise noun phrases and bullet points, not full sentences
- decisions must be items that were **agreed upon or finalized**.
- action_items use checkbox format: "- [ ] [Owner] Description (due: YYYY-MM-DD)"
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
  short_summary?: string;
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
      shortSummary: typeof parsed.short_summary === 'string' ? parsed.short_summary : '',
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      decisions: toStringArray(parsed.decisions),
      actionItems: toStringArray(parsed.action_items),
    };
  }
}

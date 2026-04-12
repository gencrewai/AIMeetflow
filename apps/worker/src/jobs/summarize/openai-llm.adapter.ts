// LLM-INPUT-BARRIER: text passed to this adapter must already have been
// sanitized by PiiSanitizerService.sanitize() in SummarizeService.
// This adapter does NOT sanitize — it trusts the single choke-point upstream.

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import type { LlmAdapter, LlmSummary } from './llm.adapter';

const SYSTEM_PROMPT = `당신은 전문 회의록 작성 AI입니다.
주어진 회의 전사 텍스트를 분석하여 다음 JSON 형식으로만 응답하세요:

{
  "summary": "회의 전체 요약 (3-5문장)",
  "decisions": ["결정 사항 1", "결정 사항 2"],
  "action_items": ["담당자: 액션 아이템 1", "담당자: 액션 아이템 2"],
  "keywords": ["핵심 키워드 1", "핵심 키워드 2"]
}

규칙:
- 반드시 한국어로 작성하세요.
- JSON 외의 텍스트는 포함하지 마세요.
- decisions는 회의에서 내려진 주요 결정 사항 목록입니다.
- action_items는 후속 작업 목록으로, 가능하면 담당자를 포함하세요.
- keywords는 회의 주제를 나타내는 핵심 키워드 목록입니다 (최대 10개).`;

interface OpenAiJsonResponse {
  summary?: string;
  decisions?: unknown[];
  action_items?: unknown[];
  keywords?: unknown[];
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

  async summarize(text: string): Promise<LlmSummary> {
    this.logger.log(
      `openai summarize — model=${this.model} inputLength=${text.length}`,
    );

    const response = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `다음 회의 전사 내용을 요약해 주세요:\n\n${text}` },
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
      keywords: toStringArray(parsed.keywords),
    };
  }
}

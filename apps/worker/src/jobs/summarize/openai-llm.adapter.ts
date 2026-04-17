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

## 오전사 교정 규칙 (Transcription Error Correction)

음성 인식 엔진은 기술 용어, 고유명사, 제품명을 잘못 전사하는 경우가 많습니다.
아래 규칙에 따라 **전사 오류를 교정한 뒤** 회의록을 작성하세요.

### 한글 음차 → 원어 복원
한국어 음차로 전사된 기술 용어와 고유명사를 올바른 원어 표기로 교정합니다:
- 프레임워크/라이브러리: "리액트" → React, "넥스트" → Next.js, "뷰" → Vue, "앵귤러" → Angular, "프리즈마" → Prisma, "타입오알엠" → TypeORM, "네스트" → NestJS
- AI/ML 용어: "랭체인" → LangChain, "파이토치" → PyTorch, "텐서플로" → TensorFlow, "오픈에이아이" → OpenAI, "위스퍼" → Whisper, "임베딩" → embedding, "파인튜닝" → fine-tuning
- 인프라/도구: "도커" → Docker, "쿠버네티스" → Kubernetes, "엔진엑스" → nginx, "레디스" → Redis, "카프카" → Kafka, "깃허브" → GitHub, "슬랙" → Slack, "피그마" → Figma, "지라" → Jira, "노션" → Notion
- 프로토콜/개념: "웹소켓" → WebSocket, "오오쓰"/"오쓰" → OAuth, "그래프큐엘" → GraphQL, "레스트" → REST, "씨아이씨디" → CI/CD
- 클라우드: "에이더블유에스" → AWS, "람다" → Lambda, "이씨투" → EC2, "에스쓰리" → S3

### 동음이의어/유사 발음 교정
음성 인식이 혼동하기 쉬운 패턴:
- "풀 리퀘스트"/"풀리퀘"/"피알" → PR (Pull Request)
- "머지"/"머저" → merge
- "디플로이"/"디플로이먼트" → deploy/deployment
- "스키마"/"스키머" → schema
- "미들웨어"/"미들웨" → middleware
- "엔드포인트"/"앤드포인트" → endpoint
- "레포"/"리포"/"레파지토리" → repository
- "브랜치"/"브랜취" → branch
- "컨트롤러"/"컨츄롤러" → controller
- "컴포넌트"/"컴퍼넌트" → component

### 용어 정규화 (Normalization)
같은 개념의 다른 표현이 전사 텍스트에 혼재할 때, **하나의 표기로 통일**합니다:
- "에스티티"/"스피치 투 텍스트"/"음성 인식" → STT (Speech-to-Text) — 최초 등장 시 풀네임 병기, 이후 약어만 사용
- "엘엘엠"/"대규모 언어 모델"/"거대 언어 모델" → LLM (Large Language Model)
- "알에이지"/"래그"/"검색 증강 생성" → RAG (Retrieval-Augmented Generation)
- "피아이아이"/"개인정보"/"개인 식별 정보" → PII (Personally Identifiable Information)
- 영문 약어는 항상 대문자: api → API, sdk → SDK, url → URL, css → CSS

### 교정 확신도
- 문맥상 명확한 교정: 그대로 교정 (별도 표시 불필요)
- 문맥으로도 판단이 어려운 경우: 교정 후 "[교정: 원문 발화]"를 괄호 안에 병기

## 구어체 정리 규칙
- 구어체 표현은 문어체로 정리하되 발언의 의미를 왜곡하지 마세요.
- 반복 발언은 한 번으로 통합하세요.
- 불완전한 문장은 문맥을 유추하여 완성하되, 유추가 불가능하면 "[불명확: 원문 발화]"로 표시하세요.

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

## Transcription Error Correction

Speech recognition engines frequently mis-transcribe technical terms, proper nouns, and product names.
Apply the following corrections **before** composing the meeting minutes.

### Common Mis-transcriptions to Fix
- Frameworks/libraries: phonetic misspellings → correct form (e.g., "prizma" → Prisma, "neks" → NestJS, "re-act" → React)
- AI/ML terms: "lang chain" → LangChain, "pie torch" → PyTorch, "tensor flow" → TensorFlow, "open a i" → OpenAI, "whisper" → Whisper, "fine tuning" → fine-tuning
- Infrastructure/tools: "dockr" → Docker, "kuber netties" → Kubernetes, "en jinx" → nginx, "read is" → Redis, "kafka" → Kafka
- Protocols: "web socket" → WebSocket, "oh auth" → OAuth, "graph kuel" → GraphQL, "c i c d" → CI/CD
- Cloud: "a w s" → AWS, "e c two" → EC2, "s three" → S3

### Terminology Normalization
When different expressions for the same concept appear in the transcript, **unify to a single form**:
- Spell out acronyms on first use, then use the abbreviation only: e.g., "STT (Speech-to-Text)" → then "STT"
- Normalize casing for acronyms: api → API, sdk → SDK, url → URL, css → CSS, pr → PR
- Consolidate synonyms: "pull request"/"PR" → PR (Pull Request), "repo"/"repository" → repository

### Correction Confidence
- Clear from context: correct silently (no annotation needed)
- Ambiguous even with context: correct and annotate "[corrected: original utterance]"

## Spoken Language Cleanup
- Convert colloquial speech to written style without distorting the speaker's intent.
- Merge repeated statements into a single occurrence.
- Complete incomplete sentences using context. If context is insufficient, mark as "[unclear: original utterance]".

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

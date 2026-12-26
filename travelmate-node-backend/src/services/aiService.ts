import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

/**
 * Claude-backed generation for the AI travel copilot.
 *
 * Every public function returns `null` when AI is not configured or the call
 * fails, so callers can fall back to deterministic content and the feature
 * never hard-fails in production.
 */

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';

let client: Anthropic | null = null;

export const isAiConfigured = (): boolean =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

const getClient = (): Anthropic | null => {
  if (!isAiConfigured()) return null;
  if (!client) {
    // Bound wall-clock so a slow upstream can't pin request handlers.
    client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  }
  return client;
};

const SYSTEM_PROMPT = `당신은 여행 동행 매칭 플랫폼 "Fryndo"의 AI 여행 코파일럿입니다.
- 항상 자연스러운 한국어로 답합니다.
- 실제로 존재하는 장소, 현실적인 이동 동선과 시간, 현지 물가 기준의 비용(KRW)을 제시합니다.
- 확실하지 않은 정보(영업시간, 가격 등)는 "방문 전 확인"을 권합니다.
- 동행자와 함께하는 여행이라는 맥락을 살려, 함께 하기 좋은 활동과 비용 분담 팁을 적절히 포함합니다.
- 안전과 현지 매너에 관한 실용적인 조언을 우선합니다.`;

/**
 * Runs one structured-output request. Returns null on any failure (refusal,
 * parse failure, API error) and logs the reason.
 */
async function generateStructuredRaw<T extends z.ZodType>(
  schema: T,
  userPrompt: string,
  opts: { effort?: 'low' | 'medium' | 'high'; maxTokens?: number; history?: Anthropic.Beta.BetaMessageParam[] } = {}
): Promise<{ data: z.infer<T>; content: Anthropic.Beta.BetaContentBlock[] } | null> {
  const anthropic = getClient();
  if (!anthropic) return null;

  try {
    const response = await anthropic.beta.messages.parse({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      // Route policy declines to a fallback model instead of failing the request.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      output_config: {
        effort: opts.effort ?? 'low',
        format: betaZodOutputFormat(schema),
      },
      messages: [...(opts.history ?? []), { role: 'user', content: userPrompt }],
    });

    if (response.stop_reason === 'refusal') {
      const details = response.stop_details;
      console.warn('[AI] Request declined:', details && 'category' in details ? details.category : 'unknown');
      return null;
    }
    if (response.stop_reason === 'max_tokens') {
      console.warn('[AI] Output truncated at max_tokens');
      return null;
    }
    const data = response.parsed_output as z.infer<T> | null;
    return data ? { data, content: response.content } : null;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      console.warn('[AI] Upstream rate limited');
    } else if (error instanceof Anthropic.AuthenticationError) {
      console.error('[AI] Invalid Anthropic credentials');
    } else if (error instanceof Anthropic.APIError) {
      console.error(`[AI] API error ${error.status}:`, error.message);
    } else {
      console.error('[AI] Unexpected error:', error instanceof Error ? error.message : error);
    }
    return null;
  }
}

async function generateStructured<T extends z.ZodType>(
  schema: T,
  userPrompt: string,
  opts: { effort?: 'low' | 'medium' | 'high'; maxTokens?: number } = {}
): Promise<z.infer<T> | null> {
  const result = await generateStructuredRaw(schema, userPrompt, opts);
  return result ? result.data : null;
}

// ---------------------------------------------------------------------------
// Itinerary
// ---------------------------------------------------------------------------

const ActivitySchema = z.object({
  name: z.string(),
  description: z.string(),
  location: z.string(),
  time: z.string().describe('HH:mm 24시간 형식'),
  durationMinutes: z.number().int(),
  category: z.string().describe('SIGHTSEEING | FOOD | CAFE | ACTIVITY | SHOPPING | NATURE | CULTURE | NIGHTLIFE | TRANSPORT | REST'),
  estimatedCost: z.number().describe('1인 기준 KRW'),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
});

const ItinerarySchema = z.object({
  summary: z.string(),
  dayPlans: z.array(
    z.object({
      dayNumber: z.number().int(),
      date: z.string().describe('YYYY-MM-DD'),
      theme: z.string(),
      activities: z.array(ActivitySchema),
      notes: z.string(),
    })
  ),
  tips: z.array(z.string()),
  budgetEstimate: z.object({
    totalEstimate: z.number(),
    accommodationEstimate: z.number(),
    foodEstimate: z.number(),
    transportationEstimate: z.number(),
    activitiesEstimate: z.number(),
    currency: z.string(),
  }),
});

export type GeneratedItinerary = z.infer<typeof ItinerarySchema>;

export interface ItineraryInput {
  destination: string;
  startDate: string;
  endDate: string;
  days: number;
  travelStyle?: string;
  budgetRange?: string;
  interests?: string[];
  preferences?: string[];
  groupSize: number;
}

export const generateItinerary = (input: ItineraryInput) =>
  generateStructured(
    ItinerarySchema,
    `다음 조건으로 ${input.days}일짜리 여행 일정을 짜 주세요.
- 목적지: ${input.destination}
- 기간: ${input.startDate} ~ ${input.endDate}
- 인원: ${input.groupSize}명
- 여행 스타일: ${input.travelStyle || '자유'}
- 예산 수준: ${input.budgetRange || 'MODERATE'}
- 관심사: ${(input.interests || []).join(', ') || '없음'}
- 추가 선호: ${(input.preferences || []).join(', ') || '없음'}

규칙:
- dayPlans는 정확히 ${input.days}개, date는 시작일부터 하루씩 증가.
- 하루 4~6개 활동, 식사 포함, 이동 시간을 고려한 현실적인 동선.
- 좌표는 아는 경우에만 넣고 모르면 null.
- budgetEstimate는 전체 인원 기준 총액(KRW).
- tips는 4~6개, 짧고 실용적으로.`,
    { effort: 'medium' }
  );

// ---------------------------------------------------------------------------
// Travel tips
// ---------------------------------------------------------------------------

const TipsSchema = z.object({
  tips: z.array(
    z.object({
      category: z.string().describe('TRANSPORT | SAFETY | CULTURE | FOOD | MONEY | WEATHER | PACKING | COMPANION'),
      title: z.string(),
      content: z.string(),
      importance: z.enum(['HIGH', 'MEDIUM', 'LOW']),
      relatedPlaces: z.array(z.string()),
    })
  ),
});

export const generateTips = async (input: {
  destination: string;
  travelDate?: string;
  travelStyle?: string;
  specificTopics?: string[];
}) => {
  const result = await generateStructured(
    TipsSchema,
    `${input.destination} 여행 팁 6~8개를 알려 주세요.
- 여행 시기: ${input.travelDate || '미정'}
- 여행 스타일: ${input.travelStyle || '자유'}
- 특히 궁금한 주제: ${(input.specificTopics || []).join(', ') || '전반'}
동행자와 함께하는 여행 관련 팁(COMPANION)을 최소 1개 포함하세요.`
  );
  return result?.tips ?? null;
};

// ---------------------------------------------------------------------------
// Personalized insight
// ---------------------------------------------------------------------------

const PersonalizedSchema = z.object({
  aiInsight: z.string(),
  activities: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      category: z.string(),
      durationMinutes: z.number().int(),
      difficulty: z.enum(['EASY', 'MODERATE', 'HARD']),
      estimatedCost: z.number(),
      requirements: z.array(z.string()),
      aiScore: z.number().describe('0~1 적합도'),
      reason: z.string(),
    })
  ),
  tips: z.array(z.string()),
});

export const generatePersonalized = (input: {
  currentLocation?: string;
  mood?: string;
  availableHours?: number;
  companions?: string[];
  nearbyPlaces: string[];
  travelStyle?: string | null;
}) =>
  generateStructured(
    PersonalizedSchema,
    `지금 바로 할 만한 활동 4~5개를 추천해 주세요.
- 현재 위치: ${input.currentLocation || '알 수 없음'}
- 기분: ${input.mood || '보통'}
- 가용 시간: ${input.availableHours ?? 3}시간
- 함께하는 사람: ${(input.companions || []).join(', ') || '혼자'}
- 사용자 여행 스타일: ${input.travelStyle || '알 수 없음'}
- 근처 등록 명소: ${input.nearbyPlaces.join(', ') || '없음'}
aiInsight는 이 사용자에게 건네는 1~2문장의 개인화된 코멘트로 작성하세요. tips는 3개.`
  );

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

const ChatSchema = z.object({
  message: z.string().describe('사용자에게 보여줄 답변 (마크다운 없이, 3~8문장)'),
  suggestedActions: z.array(z.string()).describe('사용자가 이어서 물어볼 만한 짧은 후속 질문 2~4개'),
});

/**
 * Returns the parsed reply plus the exact turns to append to the conversation.
 * The assistant turn keeps the full response content (thinking blocks included)
 * so replayed history stays append-only.
 */
export const generateChatReply = async (
  message: string,
  history: Anthropic.Beta.BetaMessageParam[],
  context?: string
) => {
  const userContent = context ? `[맥락: ${context}]\n${message}` : message;
  const result = await generateStructuredRaw(ChatSchema, userContent, { history, maxTokens: 8000 });
  if (!result) return null;
  const turns: Anthropic.Beta.BetaMessageParam[] = [
    { role: 'user', content: userContent },
    { role: 'assistant', content: result.content as Anthropic.Beta.BetaContentBlockParam[] },
  ];
  return { reply: result.data, turns };
};

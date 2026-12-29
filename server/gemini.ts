import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured in the server environment. Configure it in Settings > Secrets to enable live Gemini AI responses.'
    );
    (err as Error & { code?: string; status?: number }).code = 'API_KEY_MISSING';
    (err as Error & { code?: string; status?: number }).status = 503;
    throw err;
  }

  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
  }

  return cachedClient;
}

export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<T> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: {
      thinking_level: params.thinkingLevel ?? 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI service returned an empty response. Please try again.');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  return JSON.parse(cleaned) as T;
}

export async function generateAssistantText(params: {
  systemInstruction: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  userMessage: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const inputBlocks = [
    ...params.history.slice(-10).map((turn) => ({
      type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: turn.text }],
    })),
    {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: params.userMessage }],
    },
  ];

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: inputBlocks,
    system_instruction: params.systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI assistant returned an empty reply. Please rephrase your question.');
  }
  return text;
}

import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/lib/db/prisma';

export const callClaude = async (
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  systemPrompt?: string,
): Promise<string> => {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL || 'https://openrouter.ai/api/v1';
  const isHeadersOpenRouter = !process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY or OPENAI_API_KEY is required for AI support agent');
  }

  const client = new Anthropic({
    apiKey,
    baseURL,
    ...(isHeadersOpenRouter
      ? {
          defaultHeaders: {
            'HTTP-Referer': process.env.BETTER_AUTH_URL || 'http://localhost:3030',
            'X-Title': 'CIT Car Rental Service',
          },
        }
      : {}),
  });

  const activeModel = process.env.AI_SUPPORT_MODEL ?? 'particle-ai/particle-1:free';

  const response = await client.messages.create({
    model: activeModel,
    max_tokens: 4096,
    system: systemPrompt || 'You are an AI assistant for CIT Car Rental staff operations.',
    messages,
  });

  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
};

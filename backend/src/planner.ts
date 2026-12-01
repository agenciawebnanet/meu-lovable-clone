import { createOpenAI } from '@ai-sdk/openai';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const ALLOWED_PATHS = [
  'package.json',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'src/main.tsx',
  'src/App.tsx',
  'src/index.css',
  'src/lib/supabase.ts',
  '.env.example',
  'supabase/migrations/0001_create_todos.sql',
  'README.md',
] as const;

const CORE_PATHS = [
  'package.json',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'src/main.tsx',
  'src/App.tsx',
  'src/index.css',
  'src/lib/supabase.ts',
  'supabase/migrations/0001_create_todos.sql',
] as const;

export const planSchema = z.object({
  appName: z.string().min(1).max(60),
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(500),
  features: z.array(z.string().min(1).max(120)).min(1).max(8),
  accent: z.enum(['indigo', 'emerald', 'rose', 'amber', 'sky', 'violet']),
  files: z.array(z.enum(ALLOWED_PATHS)).min(1).max(ALLOWED_PATHS.length),
});

export type Plan = z.infer<typeof planSchema> & { resolvedFiles: string[] };

const INSTRUCTIONS = [
  'Você é um planejador de aplicações full-stack.',
  'Analise o pedido do usuário e produza um plano curto para um app React + Vite + Tailwind + Supabase.',
  'O app gerado sempre terá autenticação por email/senha e uma tabela todos com RLS.',
  'Use apenas os caminhos de arquivo permitidos pelo schema.',
  'Inclua sempre package.json, index.html, vite.config.ts, tsconfig.json, src/main.tsx, src/App.tsx, src/index.css, src/lib/supabase.ts e a migration SQL.',
  'features deve ser uma lista de funcionalidades em português, curtas e objetivas.',
  'appName deve ser um slug kebab-case apto para URL.',
  'Responda apenas com o objeto estruturado.',
].join(' ');

function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('O modelo não retornou um JSON válido.');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function planApp(
  prompt: string,
  apiKey: string,
  modelId: string,
): Promise<{ plan: Plan; tokens: number }> {
  const provider = createOpenAI({
    apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
    name: 'openrouter',
  });
  const model = provider.chat(modelId);

  let raw: unknown;
  let tokens = 0;

  try {
    const result = await generateText({
      model,
      instructions: INSTRUCTIONS,
      prompt,
      output: Output.object({ schema: planSchema }),
    });
    raw = result.output;
    tokens = result.usage.totalTokens ?? 0;
  } catch {
    // Alguns modelos gratuitos não suportam response_format JSON. Tentativa de fallback.
    const result = await generateText({
      model,
      instructions: `${INSTRUCTIONS} Responda com um único objeto JSON sem markdown.`,
      prompt,
    });
    raw = extractJson(result.text);
    tokens = result.usage.totalTokens ?? 0;
  }

  const parsed = planSchema.parse(raw);
  const resolvedFiles = Array.from(new Set([...CORE_PATHS, ...parsed.files]));

  return { plan: { ...parsed, resolvedFiles }, tokens };
}

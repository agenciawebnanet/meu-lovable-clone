function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

export function getConfig() {
  return {
    openRouterApiKey: required('OPENROUTER_API_KEY'),
    openRouterModel: process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat-v3-0324:free',
    githubToken: required('GITHUB_TOKEN'),
    githubRepo: required('GITHUB_REPO'),
    vercelToken: process.env.VERCEL_TOKEN,
    vercelPreviewProject: process.env.VERCEL_PREVIEW_PROJECT,
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  };
}

export type Config = ReturnType<typeof getConfig>;

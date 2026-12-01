import { metric } from '@vercel/functions';
import { getConfig } from './env.js';
import { createBranch, writeFile } from './github.js';
import { planApp } from './planner.js';
import { deployPreview } from './preview.js';
import { buildFiles } from './template.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

type Step = { name: string; durationMs: number; detail: string };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request): Promise<Response> {
  const startedAt = performance.now();

  try {
    const body = (await request.json()) as { prompt?: unknown };
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

    if (prompt.length < 5 || prompt.length > 2000) {
      return json({ error: 'O prompt deve ter entre 5 e 2000 caracteres.' }, 400);
    }

    const config = getConfig();
    const steps: Step[] = [];

    const planStart = performance.now();
    const { plan, tokens } = await planApp(
      prompt,
      config.openRouterApiKey,
      config.openRouterModel,
    );
    steps.push({
      name: 'planejamento',
      durationMs: Math.round(performance.now() - planStart),
      detail: `${plan.files.length} arquivos no plano · ${tokens} tokens`,
    });

    const branch = `ai-iteration-${Date.now()}`;
    const branchStart = performance.now();
    await createBranch(config.githubToken, config.githubRepo, branch);
    steps.push({
      name: 'branch',
      durationMs: Math.round(performance.now() - branchStart),
      detail: branch,
    });

    const files = buildFiles(plan);
    const writeStart = performance.now();
    for (const [path, content] of Object.entries(files)) {
      await writeFile(
        config.githubToken,
        config.githubRepo,
        branch,
        path,
        content,
        `feat: gerar ${path} via IA (${plan.appName})`,
      );
    }
    steps.push({
      name: 'arquivos',
      durationMs: Math.round(performance.now() - writeStart),
      detail: `${Object.keys(files).length} arquivos gravados`,
    });

    let previewUrl: string | null = null;
    let deploymentId: string | null = null;
    if (config.vercelToken && config.vercelPreviewProject) {
      const deployStart = performance.now();
      const deployment = await deployPreview(
        config.vercelToken,
        config.vercelPreviewProject,
        plan.appName,
        files,
      );
      previewUrl = deployment.url;
      deploymentId = deployment.id;
      steps.push({
        name: 'deploy',
        durationMs: Math.round(performance.now() - deployStart),
        detail: `preview ${deployment.readyState}`,
      });
    } else {
      steps.push({
        name: 'deploy',
        durationMs: 0,
        detail: 'pulado: VERCEL_TOKEN / VERCEL_PREVIEW_PROJECT ausentes',
      });
    }

    const durationMs = Math.round(performance.now() - startedAt);
    metric('agent.request', 1, { outcome: 'success' });
    metric('agent.duration_ms', durationMs, { outcome: 'success' });
    metric('agent.plan_tokens', tokens);

    return json({
      status: 'ok',
      plan,
      branch,
      files: Object.keys(files),
      previewUrl,
      deploymentId,
      steps,
      durationMs,
      githubUrl: `https://github.com/${config.githubRepo}/tree/${encodeURIComponent(branch)}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    metric('agent.request', 1, { outcome: 'error' });
    metric('agent.duration_ms', Math.round(performance.now() - startedAt), { outcome: 'error' });
    console.error('[agent] falha:', message);
    return json({ status: 'error', error: message }, 500);
  }
}

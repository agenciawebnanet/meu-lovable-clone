import { useState, type FormEvent } from 'react';

type Step = { name: string; durationMs: number; detail: string };

type Result = {
  status: 'ok';
  plan: {
    appName: string;
    title: string;
    description: string;
    features: string[];
    accent: string;
    files: string[];
  };
  branch: string;
  files: string[];
  previewUrl: string | null;
  githubUrl: string;
  steps: Step[];
  durationMs: number;
};

type ErrorResult = { status: 'error'; error: string };

const EXAMPLES = [
  'Crie um app de tarefas com login',
  'Um painel simples para anotar ideias com autenticação',
  'Lista de hábitos diários com Supabase',
];

const LABELS: Record<string, string> = {
  planejamento: 'Planejando com IA',
  branch: 'Criando branch no GitHub',
  arquivos: 'Gravando arquivos',
  deploy: 'Fazendo deploy do preview',
};

export default function App() {
  const [prompt, setPrompt] = useState(EXAMPLES[0]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (loading || prompt.trim().length < 5) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      const data = (await response.json()) as Result | ErrorResult;
      if (!response.ok || data.status === 'error') {
        throw new Error('error' in data ? data.error : 'Falha ao gerar o aplicativo.');
      }
      setResult(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao gerar o aplicativo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-4xl px-6 py-14">
        <header className="mb-10">
          <span className="inline-flex rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-300">
            AI App Builder
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
            Descreva. Gere. Publique.
          </h1>
          <p className="mt-4 max-w-2xl text-slate-400">
            Um construtor full-stack minimalista: a IA planeja os arquivos, o agente salva tudo em uma
            branch nova no GitHub e envia um preview para a Vercel.
          </p>
        </header>

        <form
          onSubmit={generate}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-2xl shadow-black/20"
        >
          <label htmlFor="prompt" className="text-sm font-semibold text-slate-300">
            O que você quer criar?
          </label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={3}
            maxLength={2000}
            className="mt-3 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 p-4 text-slate-100 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            placeholder="Ex.: Crie um app de tarefas com login"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPrompt(example)}
                className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400 transition hover:border-slate-500 hover:text-slate-200"
              >
                {example}
              </button>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-4">
            <button
              type="submit"
              disabled={loading || prompt.trim().length < 5}
              className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'Gerando...' : 'Gerar aplicativo'}
            </button>
            <span className="text-xs text-slate-500">{prompt.length}/2000</span>
          </div>
        </form>

        {loading && (
          <div className="mt-8 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-6">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 animate-pulse rounded-full bg-indigo-400" />
              <p className="font-medium text-indigo-200">Agente executando...</p>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Planejamento → branch → arquivos → deploy. Isso pode levar alguns segundos.
            </p>
          </div>
        )}

        {error && (
          <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
            <strong className="block text-base">Não foi possível concluir</strong>
            <span className="mt-1 block break-words">{error}</span>
          </div>
        )}

        {result && (
          <section className="mt-8 space-y-6">
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                    Aplicativo gerado
                  </p>
                  <h2 className="mt-1 text-2xl font-bold">{result.plan.title}</h2>
                </div>
                <span className="rounded-full bg-slate-800 px-3 py-1 font-mono text-xs text-slate-300">
                  {result.durationMs} ms
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-300">{result.plan.description}</p>

              <div className="mt-5 flex flex-wrap gap-2">
                {result.plan.features.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300"
                  >
                    {feature}
                  </span>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                {result.previewUrl && (
                  <a
                    href={result.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400"
                  >
                    Abrir preview →
                  </a>
                )}
                <a
                  href={result.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-slate-600 px-5 py-3 font-semibold text-slate-200 transition hover:border-slate-400"
                >
                  Ver branch no GitHub ↗
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h3 className="font-semibold">Etapas da execução</h3>
              <ol className="mt-4 space-y-3">
                {result.steps.map((step) => (
                  <li key={step.name} className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-xs text-emerald-300">
                      ✓
                    </span>
                    <span className="font-medium">{LABELS[step.name] ?? step.name}</span>
                    <span className="text-slate-500">{step.detail}</span>
                    <span className="ml-auto font-mono text-xs text-slate-500">
                      {step.durationMs} ms
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h3 className="font-semibold">Arquivos criados</h3>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {result.files.map((file) => (
                  <li key={file} className="font-mono text-xs text-slate-400">
                    {file}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

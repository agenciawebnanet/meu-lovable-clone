import type { Plan } from './planner.js';

const ACCENTS: Record<string, { bg: string; text: string; button: string; chip: string }> = {
  indigo: {
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    button: 'bg-indigo-600 hover:bg-indigo-700',
    chip: 'bg-indigo-100 text-indigo-700',
  },
  emerald: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    button: 'bg-emerald-600 hover:bg-emerald-700',
    chip: 'bg-emerald-100 text-emerald-700',
  },
  rose: {
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    button: 'bg-rose-600 hover:bg-rose-700',
    chip: 'bg-rose-100 text-rose-700',
  },
  amber: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    button: 'bg-amber-600 hover:bg-amber-700',
    chip: 'bg-amber-100 text-amber-700',
  },
  sky: {
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    button: 'bg-sky-600 hover:bg-sky-700',
    chip: 'bg-sky-100 text-sky-700',
  },
  violet: {
    bg: 'bg-violet-50',
    text: 'text-violet-700',
    button: 'bg-violet-600 hover:bg-violet-700',
    chip: 'bg-violet-100 text-violet-700',
  },
};

const SQL = `create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;

create policy "Usuarios leem apenas seus todos"
  on public.todos for select
  using (auth.uid() = user_id);

create policy "Usuarios criam apenas seus todos"
  on public.todos for insert
  with check (auth.uid() = user_id);

create policy "Usuarios atualizam apenas seus todos"
  on public.todos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Usuarios excluem apenas seus todos"
  on public.todos for delete
  using (auth.uid() = user_id);
`;

function appSource(plan: Plan): string {
  const accent = ACCENTS[plan.accent];
  const features = plan.features
    .map((f) => `      <li className="${accent.chip} rounded-full px-3 py-1 text-xs font-medium">${escapeJsx(f)}</li>`)
    .join('\n');

  return `import { useEffect, useState, type FormEvent } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';

type Todo = { id: string; title: string; done: boolean };
type SessionUser = { id: string; email?: string } | null;

export default function App() {
  const [user, setUser] = useState<SessionUser>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(function (result) {
      if (!active) return;
      setUser(result.data.session?.user ?? null);
      setLoading(false);
    });
    var subscription = supabase.auth.onAuthStateChange(function (_event, session) {
      setUser(session?.user ?? null);
    }).data.subscription;
    return function () {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setTodos([]);
      return;
    }
    supabase
      .from('todos')
      .select('id, title, done')
      .order('created_at', { ascending: false })
      .then(function (result) {
        if (result.error) setMessage(result.error.message);
        else setTodos((result.data ?? []) as Todo[]);
      });
  }, [user]);

  async function signIn(event: FormEvent, mode: 'up' | 'in') {
    event.preventDefault();
    setMessage('');
    var result = mode === 'up'
      ? await supabase.auth.signUp({ email: email, password: password })
      : await supabase.auth.signInWithPassword({ email: email, password: password });
    if (result.error) setMessage(result.error.message);
    else if (mode === 'up') setMessage('Cadastro realizado. Verifique seu email se a confirmacao estiver ativa.');
  }

  async function addTodo(event: FormEvent) {
    event.preventDefault();
    if (!user || !title.trim()) return;
    setMessage('');
    var result = await supabase
      .from('todos')
      .insert({ title: title.trim(), user_id: user.id })
      .select('id, title, done')
      .single();
    if (result.error) setMessage(result.error.message);
    else {
      setTodos([result.data as Todo].concat(todos));
      setTitle('');
    }
  }

  async function toggleTodo(todo: Todo) {
    var result = await supabase
      .from('todos')
      .update({ done: !todo.done })
      .eq('id', todo.id)
      .select('id, title, done')
      .single();
    if (result.error) setMessage(result.error.message);
    else setTodos(todos.map(function (t) { return t.id === todo.id ? (result.data as Todo) : t; }));
  }

  async function removeTodo(id: string) {
    var result = await supabase.from('todos').delete().eq('id', id);
    if (result.error) setMessage(result.error.message);
    else setTodos(todos.filter(function (t) { return t.id !== id; }));
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12 text-slate-800">
      <div className="mx-auto max-w-2xl">
        <header className="${accent.bg} mb-8 rounded-3xl p-8">
          <p className="text-sm font-semibold uppercase tracking-widest ${accent.text}">App gerado por IA</p>
          <h1 className="mt-2 text-4xl font-bold">${escapeJsx(plan.title)}</h1>
          <p className="mt-3 text-slate-600">${escapeJsx(plan.description)}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
${features}
          </ul>
        </header>

        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
            Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variaveis de ambiente do projeto.
          </div>
        )}

        {message && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{message}</div>
        )}

        {loading ? (
          <p className="text-slate-500">Carregando...</p>
        ) : !user ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold">Entre para continuar</h2>
            <form onSubmit={function (e) { void signIn(e, 'in'); }} className="flex flex-col gap-3">
              <input className="rounded-lg border border-slate-300 px-3 py-2" type="email" required placeholder="voce@email.com" value={email} onChange={function (e) { setEmail(e.target.value); }} />
              <input className="rounded-lg border border-slate-300 px-3 py-2" type="password" required placeholder="Senha" value={password} onChange={function (e) { setPassword(e.target.value); }} />
              <div className="flex gap-3">
                <button className="rounded-lg ${accent.button} px-4 py-2 font-semibold text-white" type="submit">Entrar</button>
                <button className="rounded-lg border border-slate-300 px-4 py-2 font-semibold" type="button" onClick={function (e) { void signIn(e as unknown as FormEvent, 'up'); }}>Criar conta</button>
              </div>
            </form>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm text-slate-500">Logado como <strong>{user.email}</strong></p>
              <button className="text-sm text-slate-500 underline" onClick={function () { void supabase.auth.signOut(); }}>Sair</button>
            </div>
            <form onSubmit={function (e) { void addTodo(e); }} className="mb-5 flex gap-2">
              <input className="flex-1 rounded-lg border border-slate-300 px-3 py-2" placeholder="Nova tarefa" value={title} onChange={function (e) { setTitle(e.target.value); }} />
              <button className="rounded-lg ${accent.button} px-4 py-2 font-semibold text-white" type="submit">Adicionar</button>
            </form>
            <ul className="space-y-2">
              {todos.map(function (todo) {
                return (
                  <li key={todo.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                    <input type="checkbox" checked={todo.done} onChange={function () { void toggleTodo(todo); }} />
                    <span className={'flex-1 ' + (todo.done ? 'text-slate-400 line-through' : '')}>{todo.title}</span>
                    <button className="text-sm text-rose-600" onClick={function () { void removeTodo(todo.id); }}>Excluir</button>
                  </li>
                );
              })}
              {todos.length === 0 && <li className="py-6 text-center text-slate-400">Nenhuma tarefa ainda.</li>}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
`;
}

function escapeJsx(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildFiles(plan: Plan): Record<string, string> {
  const pkg = {
    name: plan.appName,
    private: true,
    version: '0.1.0',
    type: 'module',
    scripts: {
      dev: 'vite --host 0.0.0.0',
      build: 'tsc --noEmit && vite build',
      preview: 'vite preview --host 0.0.0.0',
    },
    dependencies: {
      '@supabase/supabase-js': '^2.119.2',
      react: '^19.3.1',
      'react-dom': '^19.3.1',
    },
    devDependencies: {
      '@tailwindcss/vite': '^4.3.5',
      '@types/react': '^19.3.3',
      '@types/react-dom': '^19.3.0',
      '@vitejs/plugin-react': '^6.3.0',
      tailwindcss: '^4.3.5',
      typescript: '^5.9.3',
      vite: '^8.4.0',
    },
  };

  const all: Record<string, string> = {
    'package.json': `${JSON.stringify(pkg, null, 2)}\n`,
    'index.html': `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeJsx(plan.title)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
    'vite.config.ts': `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          types: ['vite/client'],
        },
        include: ['src', 'vite.config.ts'],
      },
      null,
      2,
    )}\n`,
    'src/main.tsx': `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
`,
    'src/App.tsx': appSource(plan),
    'src/index.css': `@import "tailwindcss";
`,
    'src/lib/supabase.ts': `import { createClient } from '@supabase/supabase-js';

var url = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
var key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export var isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export var supabase = createClient(url, key);
`,
    '.env.example': `VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-publica
`,
    'supabase/migrations/0001_create_todos.sql': SQL,
    'README.md': `# ${plan.title}

${plan.description}

## Funcionalidades

${plan.features.map((f) => `- ${f}`).join('\n')}

## Executar localmente

\`\`\`bash
npm install
cp .env.example .env.local
# preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
\`\`\`

## Banco de dados

Aplique \`supabase/migrations/0001_create_todos.sql\` no SQL Editor do Supabase.
A tabela \`todos\` usa Row Level Security: cada usuario ve apenas seus proprios registros.
`,
  };

  const selected: Record<string, string> = {};
  for (const path of plan.resolvedFiles) {
    if (all[path]) selected[path] = all[path];
  }
  return selected;
}

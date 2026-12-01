const API = 'https://api.github.com';

type GithubFileResponse = {
  sha?: string;
  content?: { sha?: string; html_url?: string };
};

async function githubFetch(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'meu-lovable-clone-agent',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...init.headers,
    },
    cache: 'no-store',
  });
}

async function assertOk(response: Response, context: string): Promise<void> {
  if (response.ok) return;
  const body = await response.text();
  throw new Error(`GitHub ${context} falhou (${response.status}): ${body.slice(0, 400)}`);
}

export async function createBranch(
  token: string,
  repo: string,
  branch: string,
): Promise<string> {
  const infoResponse = await githubFetch(token, `/repos/${repo}`);
  await assertOk(infoResponse, 'leitura do repositório');
  const info = (await infoResponse.json()) as { default_branch: string };

  const refResponse = await githubFetch(
    token,
    `/repos/${repo}/git/ref/heads/${encodeURIComponent(info.default_branch)}`,
  );
  await assertOk(refResponse, 'leitura da branch padrão');
  const ref = (await refResponse.json()) as { object: { sha: string } };

  const createResponse = await githubFetch(token, `/repos/${repo}/git/refs`, {
    method: 'POST',
    body: JSON.stringify({
      ref: `refs/heads/${branch}`,
      sha: ref.object.sha,
    }),
  });
  await assertOk(createResponse, 'criação da branch');

  return branch;
}

export async function writeFile(
  token: string,
  repo: string,
  branch: string,
  path: string,
  content: string,
  message: string,
): Promise<string> {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const existing = await githubFetch(
    token,
    `/repos/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
  );

  let sha: string | undefined;
  if (existing.ok) {
    const data = (await existing.json()) as GithubFileResponse;
    sha = data.sha;
  } else if (existing.status !== 404) {
    await assertOk(existing, `leitura de ${path}`);
  }

  const response = await githubFetch(
    token,
    `/repos/${repo}/contents/${encodedPath}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        message,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch,
        ...(sha ? { sha } : {}),
      }),
    },
  );
  await assertOk(response, `escrita de ${path}`);
  const data = (await response.json()) as GithubFileResponse;
  return data.content?.sha ?? '';
}

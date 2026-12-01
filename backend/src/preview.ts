type DeployResult = {
  url: string;
  id: string;
  readyState: string;
};

export async function deployPreview(
  token: string,
  project: string,
  appName: string,
  files: Record<string, string>,
): Promise<DeployResult> {
  const response = await fetch(
    'https://api.vercel.com/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: appName,
        project,
        target: 'preview',
        files: Object.entries(files).map(([file, content]) => ({
          file,
          data: Buffer.from(content, 'utf8').toString('base64'),
          encoding: 'base64',
        })),
        projectSettings: {
          framework: 'vite',
          buildCommand: 'npm install && npm run build',
          installCommand: 'npm install',
          outputDirectory: 'dist',
          nodeVersion: '26.x',
        },
        meta: {
          generated_by: 'meu-lovable-clone',
          app_name: appName,
        },
      }),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Vercel deploy falhou (${response.status}): ${body.slice(0, 400)}`);
  }

  const data = (await response.json()) as { url?: string; id?: string; readyState?: string };
  if (!data.url) {
    throw new Error('A Vercel não retornou URL de preview.');
  }

  return {
    url: `https://${data.url}`,
    id: data.id ?? '',
    readyState: data.readyState ?? 'QUEUED',
  };
}

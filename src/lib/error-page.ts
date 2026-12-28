export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Não foi possível carregar esta página · Ecossistema IA</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root { color-scheme: dark; }
      body { font: 15px/1.5 "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif; background: radial-gradient(48rem 32rem at 90% 0%, oklch(0.56 0.165 232 / 30%), transparent 60%), oklch(0.175 0.044 238); color: oklch(0.985 0.005 230); display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; border-radius: 1rem; background: oklch(0.215 0.052 238); border: 1px solid oklch(0.74 0.095 228 / 18%); box-shadow: 0 18px 40px oklch(0.08 0.04 240 / 45%); }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: oklch(0.75 0.035 230); margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.55rem 1.15rem; border-radius: 9999px; font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: oklch(0.665 0.215 36); color: oklch(0.99 0.005 38); }
      .secondary { background: oklch(0.265 0.058 236); color: oklch(0.985 0.005 230); border-color: oklch(0.74 0.095 228 / 20%); }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Não foi possível carregar esta página</h1>
      <p>Ocorreu um erro inesperado no servidor. Tente novamente ou volte para o início.</p>
      <div class="actions">
        <button type="button" class="primary" onclick="location.reload()">Tentar novamente</button>
        <a class="secondary" href="/">Voltar ao painel</a>
      </div>
    </div>
  </body>
</html>`;
}

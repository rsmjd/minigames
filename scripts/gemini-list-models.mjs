// Lista os modelos Gemini disponiveis para a API key, filtrando os que geram imagem.
// Uso: node scripts/gemini-list-models.mjs
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Defina GEMINI_API_KEY no ambiente antes de rodar.');
  process.exit(1);
}

const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
const json = await res.json();
if (!res.ok) {
  console.error('Erro da API Gemini:', JSON.stringify(json, null, 2));
  process.exit(1);
}

for (const m of json.models ?? []) {
  const methods = m.supportedGenerationMethods ?? [];
  if (methods.includes('generateContent')) {
    console.log(m.name, '|', methods.join(','));
  }
}

// Manda um screenshot pro Gemini pedindo uma versao melhorada da tela.
// Uso: node scripts/gemini-improve.mjs <imagem-entrada> "<prompt>" <imagem-saida>
// Precisa da variavel de ambiente GEMINI_API_KEY, ou de um arquivo scripts/.gemini-key com a key (1 linha, sem aspas).
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , inputPath, prompt, outputPath] = process.argv;
const keyFile = join(fileURLToPath(new URL('.', import.meta.url)), '.gemini-key');
const apiKey = process.env.GEMINI_API_KEY || (await readFile(keyFile, 'utf8').catch(() => '')).trim();
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

if (!inputPath || !prompt || !outputPath) {
  console.error('Uso: node scripts/gemini-improve.mjs <imagem-entrada> "<prompt>" <imagem-saida>');
  process.exit(1);
}
if (!apiKey) {
  console.error('Defina GEMINI_API_KEY no ambiente, ou crie scripts/.gemini-key com a key em uma linha.');
  process.exit(1);
}

const mimeByExt = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const mimeType = mimeByExt[extname(inputPath).toLowerCase()] || 'image/png';
const imageBytes = await readFile(inputPath);
const imageBase64 = imageBytes.toString('base64');

const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
const body = {
  contents: [{
    parts: [
      { text: prompt },
      { inlineData: { mimeType, data: imageBase64 } },
    ],
  }],
};

const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const json = await res.json();
if (!res.ok) {
  console.error('Erro da API Gemini:', JSON.stringify(json, null, 2));
  process.exit(1);
}

const parts = json.candidates?.[0]?.content?.parts ?? [];
let savedImage = false;
for (const part of parts) {
  if (part.text) console.log('--- Texto do Gemini ---\n' + part.text + '\n');
  if (part.inlineData?.data) {
    await writeFile(outputPath, Buffer.from(part.inlineData.data, 'base64'));
    console.log(`Imagem salva em ${outputPath}`);
    savedImage = true;
  }
}
if (!savedImage) console.log('O Gemini nao devolveu imagem, so texto (acima).');

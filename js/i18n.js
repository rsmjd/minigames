// Arquivos de traducao (spec secao 2): nenhum texto fixo no codigo, so chaves.
let dict = {};

export async function setLang(lang) {
  const res = await fetch(`locales/${lang}.json`, { cache: 'no-store' });
  dict = await res.json();
}

export function t(key, params = {}) {
  let str = dict[key] ?? key;
  for (const [k, v] of Object.entries(params)) str = str.replaceAll(`{${k}}`, v);
  return str;
}

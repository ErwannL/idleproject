// Langues du site. Ajouter une langue : créer site/i18n/<code>.js (mêmes clés que en.js), puis l'ajouter à LANGS.
// Prévues : ja (日本語), ko (한국어), zh (简体中文) — une clé absente retombe sur l'anglais.
export const LANGS = [
  { code: 'en', label: 'EN', name: 'English', hreflang: 'en' },
  { code: 'fr', label: 'FR', name: 'Français', hreflang: 'fr' },
  // { code: 'ja', label: 'JP', name: '日本語', hreflang: 'ja' },
  // { code: 'ko', label: 'KR', name: '한국어', hreflang: 'ko' },
  // { code: 'zh', label: 'ZH', name: '简体中文', hreflang: 'zh-Hans' },
];
export const DEFAULT_LANG = 'en';
// Un import dynamique peut échouer (réseau coupé, page restée ouverte pendant une mise en ligne, cache périmé) :
// on réessaie avec une adresse neuve et un délai croissant, sinon on renvoie null (jamais d'exception) :
// la page garde alors la langue déjà chargée ou les textes d'origine du HTML.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const loadLang = async (code) => {
  for (let i = 0; i < 3; i += 1) {
    try { return (await import(i ? `./${code}.js?r=${Date.now()}${i}` : `./${code}.js`)).default; } catch { /* nouvel essai */ }
    if (i < 2) await wait(800 * (i + 1));
  }
  return null;
};

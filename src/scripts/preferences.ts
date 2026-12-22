import { translateHindi } from '../data/hindi';

type Language = 'en' | 'hi';
type Theme = 'light' | 'dark';
const root = document.documentElement;
const guideRoute = location.pathname.match(/^\/guides\/steel-almirah\/(en|hi)\/?$/);
const languageKey = 'tulsi-language';
const themeKey = 'tulsi-theme';
const motionKey = 'tulsi-leaf-motion';
const attributes = ['alt', 'title', 'aria-label', 'placeholder'] as const;

function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function savePreference(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
}

let language: Language = guideRoute ? guideRoute[1] as Language : readPreference(languageKey) === 'hi' ? 'hi' : 'en';
let theme: Theme = root.dataset.theme === 'dark' ? 'dark' : 'light';

const originals = new WeakMap<Text, string>();
const attributeOriginals = new WeakMap<Element, Map<string, string>>();
const excluded = 'script, style, template, [data-no-translate], [translate="no"]';

function translateText(node: Text) {
  const parent = node.parentElement;
  if (!parent || parent.closest(excluded)) return;
  const current = node.data;
  if (!current.trim()) return;
  let original = originals.get(node);
  if (original === undefined || (current !== original && current !== translated(original))) {
    original = current;
    originals.set(node, original);
  }
  const next = language === 'hi' ? translated(original) : original;
  if (next !== current) node.data = next;
}

function translated(original: string) {
  const text = original.trim();
  return original.replace(text, translateHindi(text));
}

function translateAttributes(element: Element) {
  if (element.closest(excluded)) return;
  let values = attributeOriginals.get(element);
  if (!values) { values = new Map(); attributeOriginals.set(element, values); }
  for (const name of attributes) {
    const current = element.getAttribute(name);
    if (!current) continue;
    let original = values.get(name);
    if (original === undefined || (current !== original && current !== translateHindi(original))) {
      original = current;
      values.set(name, original);
    }
    const next = language === 'hi' ? translateHindi(original) : original;
    if (next !== current) element.setAttribute(name, next);
  }
}

function localizeScope(scope: Node) {
  if (scope instanceof Text) { translateText(scope); return; }
  if (!(scope instanceof Element)) return;
  if (scope.closest(excluded)) return;
  translateAttributes(scope);
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    if (node instanceof Text) translateText(node);
    else if (node instanceof Element) translateAttributes(node);
    node = walker.nextNode();
  }
}

function updateGuideLinks() {
  document.querySelectorAll<HTMLAnchorElement>('a[href^="/guides/steel-almirah/"]').forEach(link => {
    // Explicit links between the two pre-rendered guides keep their destination.
    if (link.hasAttribute('data-guide-language')) return;
    link.href = `/guides/steel-almirah/${language}/`;
  });
}

const titleEnglish = document.title;
const observer = new MutationObserver(records => {
  for (const record of records) {
    if (record.type === 'characterData') localizeScope(record.target);
    else if (record.type === 'attributes' && record.target instanceof Element) translateAttributes(record.target);
    else record.addedNodes.forEach(localizeScope);
  }
});

function applyLanguage() {
  root.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
  root.dataset.language = language;
  savePreference(languageKey, language);
  document.querySelectorAll<HTMLButtonElement>('button[data-language]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  });
  localizeScope(document.body);
  document.title = language === 'hi' ? translateHindi(titleEnglish) : titleEnglish;
  updateGuideLinks();
}

function applyTheme() {
  root.dataset.theme = theme;
  savePreference(themeKey, theme);
  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  if (button) {
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.setAttribute('aria-label', theme === 'dark' ? (language === 'hi' ? 'लाइट मोड' : 'Light mode') : (language === 'hi' ? 'डार्क मोड' : 'Dark mode'));
    button.title = button.getAttribute('aria-label')!;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#372e24' : '#fff8ef');
}

document.querySelectorAll<HTMLButtonElement>('button[data-language]').forEach(button => {
  button.addEventListener('click', () => {
    const selection = button.dataset.language as Language;
    if (selection === language) return;
    language = selection;
    savePreference(languageKey, language);
    if (guideRoute) {
      location.href = `/guides/steel-almirah/${language}/${location.search}${location.hash}`;
      return;
    }
    applyLanguage();
    applyTheme();
  });
});

document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  applyTheme();
});
const motionToggle = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
if (motionToggle) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function updateMotion() {
    motionToggle!.hidden = reducedMotion.matches;
    motionToggle!.textContent = root.dataset.leafMotion === 'paused' ? 'Resume leaf animation' : 'Pause leaf animation';
  }
  motionToggle.addEventListener('click', () => {
    root.dataset.leafMotion = root.dataset.leafMotion === 'paused' ? 'running' : 'paused';
    savePreference(motionKey, root.dataset.leafMotion);
    updateMotion();
  });
  reducedMotion.addEventListener('change', updateMotion);
  updateMotion();
}
function updateVisibility() {
  root.toggleAttribute('data-page-hidden', document.hidden);
}
document.addEventListener('visibilitychange', updateVisibility);
updateVisibility();
applyLanguage();
applyTheme();
observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...attributes] });

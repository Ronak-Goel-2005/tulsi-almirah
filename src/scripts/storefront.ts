import { productEnquiry } from '../lib/catalogue';

function preparePhoto(image: HTMLImageElement) {
  const figure = image.closest('figure')!;
  const caption = figure.querySelector('figcaption')!;
  const fallback = figure.querySelector<HTMLElement>('.model-photo-error')!;
  const retry = fallback.querySelector('button')!;
  let source: string | undefined;

  function load(url: string) {
    image.hidden = false;
    fallback.hidden = true;
    image.src = url;
  }

  image.addEventListener('error', () => {
    image.hidden = true;
    fallback.hidden = false;
  });
  retry.addEventListener('click', () => {
    if (!source) return;
    const url = new URL(source);
    url.searchParams.set('retry', String(Date.now()));
    caption.focus({ preventScroll: true });
    load(url.href);
  });

  return (url: string | undefined, alt: string, label: string) => {
    figure.hidden = !url;
    if (!url) return;
    source = new URL(url, document.baseURI).href;
    image.alt = alt;
    caption.textContent = label;
    if (image.src === source && image.complete && image.naturalWidth) return;
    // Remove a previous request so reopening the same failed photo starts fresh.
    image.removeAttribute('src');
    load(source);
  };
}

const intro = document.querySelector<HTMLButtonElement>('.site-intro')!;
const motionPreference = matchMedia('(prefers-reduced-motion: no-preference)');
const storefront = document.querySelectorAll<HTMLElement>('.skip, .site-header, main, .site-footer');
let introTimer: ReturnType<typeof setTimeout>;

function finishIntro() {
  if (intro.hidden) return;
  clearTimeout(introTimer);
  const restoreFocus = document.activeElement === intro;
  intro.hidden = true;
  document.body.classList.remove('has-opening-intro');
  storefront.forEach((element) => { element.inert = false; });
  if (restoreFocus) document.querySelector<HTMLElement>('#main')!.focus({ preventScroll: true });
  intro.dispatchEvent(new Event('introend'));
}

function fadeIntro() {
  if (intro.classList.contains('is-fading')) return;
  clearTimeout(introTimer);
  intro.classList.add('is-fading');
  introTimer = setTimeout(finishIntro, 600);
}

intro.addEventListener('click', fadeIntro);
intro.addEventListener('animationend', (event) => {
  if (event.target === intro) finishIntro();
});
motionPreference.addEventListener('change', () => {
  if (!motionPreference.matches) finishIntro();
});
document.addEventListener('keydown', (event) => {
  if (intro.hidden || event.key !== 'Escape') return;
  event.preventDefault();
  fadeIntro();
});
const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
const referrer = document.referrer ? new URL(document.referrer) : undefined;
const returningHome = navigation?.type === 'back_forward'
  || (navigation?.type === 'navigate' && referrer?.origin === location.origin);
const landingAtTop = !location.hash || location.hash === '#top';

let introSeen = false;
try { introSeen = sessionStorage.getItem('tulsi-intro-seen') === 'true'; } catch {}
if (motionPreference.matches && !returningHome && landingAtTop && !location.search && !introSeen && document.documentElement.dataset.leafMotion !== 'paused') {
  try { sessionStorage.setItem('tulsi-intro-seen', 'true'); } catch {}
  const artwork = intro.querySelector<HTMLTemplateElement>('#intro-artwork')!;
  artwork.replaceWith(artwork.content);
  storefront.forEach((element) => { element.inert = true; });
  document.body.classList.add('has-opening-intro');
  intro.hidden = false;
  introTimer = setTimeout(fadeIntro, 2500);
}

const dialog = document.querySelector<HTMLDialogElement>('#model-dialog')!;
if (typeof dialog.showModal === 'function') {
  enableModelDetails(dialog, document.querySelectorAll<HTMLElement>('.product'), intro);
}

function enableModelDetails(dialog: HTMLDialogElement, products: NodeListOf<HTMLElement>, intro: HTMLButtonElement) {
  const modelTitle = dialog.querySelector('#model-title')!;
  const modelDescription = dialog.querySelector('#model-description')!;
  const specs = dialog.querySelector<HTMLElement>('.model-specs')!;
  const modelSizeLabel = dialog.querySelector('#model-size-label')!;
  const modelSize = dialog.querySelector('#model-size')!;
  const modelCode = dialog.querySelector('#model-code')!;
  const catalogueEntry = dialog.querySelector<HTMLDetailsElement>('.model-catalogue-entry')!;
  const catalogueSummary = dialog.querySelector('#model-catalogue-summary')!;
  const catalogueNote = dialog.querySelector('#model-catalogue-note')!;
  const catalogueSizeNote = dialog.querySelector<HTMLElement>('#model-catalogue-size-note')!;
  const catalogueSize = dialog.querySelector('#model-catalogue-size')!;
  const gallery = dialog.querySelector<HTMLElement>('.model-photos')!;
  const showFront = preparePhoto(dialog.querySelector<HTMLImageElement>('#model-front')!);
  const showInside = preparePhoto(dialog.querySelector<HTMLImageElement>('#model-inside')!);
  const showAlternate = preparePhoto(dialog.querySelector<HTMLImageElement>('#model-alternate')!);
  const whatsappLink = dialog.querySelector<HTMLAnchorElement>('#ask-whatsapp')!;
  const modelPageLink = dialog.querySelector<HTMLAnchorElement>('#model-page-link')!;
  const models = new Map<string, { product: HTMLElement; link: HTMLAnchorElement }>();
  let activeModel: string | undefined;

  for (const product of products) {
    const link = product.querySelector<HTMLAnchorElement>('[data-view-model]')!;
    models.set(product.id, { product, link });

  }

  function syncModel() {
    if (!intro.hidden) return;
    const id = new URLSearchParams(location.search).get('model');
    const details = id ? models.get(id) : undefined;
    if (!id || !details) {
      if (dialog.open) dialog.close();
      const link = activeModel ? models.get(activeModel)?.link : undefined;
      activeModel = undefined;
      if (link) {
        requestAnimationFrame(() => {
          if (!dialog.open && document.activeElement === document.body) link.focus();
        });
      }
      return;
    }
    const { product, link } = details;
    const model = product.dataset.modelName ?? '';
    const thumbnail = product.querySelector('img')!;
    const notes = product.querySelector<HTMLTemplateElement>('template[data-catalogue-page]')!;
    const { catalogueCode: code, catalogueSize: printedSize, interiorPhoto: interior, alternatePhoto, alternateCaption } = product.dataset;
    const size = product.querySelector('.product-size')?.textContent;
    activeModel = id;
    modelTitle.textContent = model;
    modelDescription.textContent = product.querySelector('.product-description')!.textContent;
    specs.hidden = !size && !code;
    modelSize.parentElement!.hidden = !size;
    modelSizeLabel.textContent = interior ? 'Width × depth × height' : 'Dimensions in catalogue order';
    modelSize.textContent = size ?? '';
    modelCode.parentElement!.hidden = !code;
    modelCode.textContent = code ?? '';
    catalogueEntry.open = false;
    catalogueSummary.textContent = `Catalogue notes · page ${notes.dataset.cataloguePage}`;
    catalogueNote.textContent = notes.content.textContent?.trim() ?? '';
    catalogueSizeNote.hidden = !printedSize;
    catalogueSize.textContent = printedSize ?? '';

    showFront(thumbnail.src, thumbnail.alt, interior ? 'Front view' : 'Catalogue photo');
    showInside(interior, `Tulsi ${model} almirah, open view`, 'Inside view');
    showAlternate(alternatePhoto, `Tulsi ${model}: ${alternateCaption}`, alternateCaption ?? '');
    gallery.dataset.photoCount = String(1 + Number(Boolean(interior)) + Number(Boolean(alternatePhoto)));

    whatsappLink.href = productEnquiry(model, code, Boolean(interior));
    modelPageLink.href = link.href;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  dialog.addEventListener('close', () => {
    if (dialog.open || !activeModel) return;
    const url = new URL(location.href);
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) {
      models.get(activeModel)?.link.focus();
    }
    if (url.searchParams.get('model') !== activeModel) return;
    if (history.state?.catalogueModel === activeModel) {
      history.back();
    } else {
      url.searchParams.delete('model');
      history.replaceState(history.state, '', url);
    }
  });
  window.addEventListener('popstate', syncModel);

  function openLinkedModel() {
    // Leave time for the browser to position a section fragment before moving focus.
    if (!intro.hidden || (location.hash && document.readyState !== 'complete')) return;
    requestAnimationFrame(() => {
      if (!dialog.open) syncModel();
    });
  }
  window.addEventListener('load', openLinkedModel, { once: true });
  intro.addEventListener('introend', openLinkedModel, { once: true });
  if (new URLSearchParams(location.search).has('model')) openLinkedModel();
}

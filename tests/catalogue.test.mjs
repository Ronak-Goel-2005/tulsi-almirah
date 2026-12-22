import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildEnquiry, matchesFilter } from '../src/lib/catalogue.ts';
import { products } from '../src/data/products.ts';
import { translateHindi } from '../src/data/hindi.ts';

const publish = process.env.SITE_DIR
  ? pathToFileURL(resolve(process.env.SITE_DIR) + '/')
  : new URL('../dist/', import.meta.url);
const read = (path) => readFile(fileURLToPath(new URL(path, publish)), 'utf8');
const html = await read('index.html');
const cards = [...html.matchAll(/<article class="product" id="([^"]+)" data-categories="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
const almirahs = cards.filter(([, , categories]) => !matchesFilter(categories, 'storage'));
const storage = cards.filter(([, , categories]) => matchesFilter(categories, 'storage'));
const collections = {
  'two-door-steel-almirahs': 'two-door',
  'three-door-steel-almirahs': 'three-door',
  'mirrored-steel-almirahs': 'mirror',
  'steel-trunks-and-storage': 'storage',
};
const guidePaths = ['/guides/steel-almirah/en/', '/guides/steel-almirah/hi/'];

async function checkWebp(path) {
  const image = await readFile(new URL(path, publish));
  assert.equal(image.toString('ascii', 0, 4), 'RIFF', path);
  assert.equal(image.toString('ascii', 8, 12), 'WEBP', path);
  return image.length;
}

test('all catalogue filters select the expected number of distinct models', () => {
  assert.equal(new Set(cards.map(([, id]) => id)).size, 20);
  const expected = { all: 12, 'two-door': 5, 'three-door': 4, 'five-door': 1, mirror: 5, dressing: 2 };
  assert.deepEqual([...html.matchAll(/data-filter="([^"]+)"/g)].map(([, filter]) => filter), Object.keys(expected));
  for (const [filter, count] of Object.entries(expected)) {
    assert.equal(almirahs.filter(([, , categories]) => matchesFilter(categories, filter)).length, count, filter);
  }
});

test('the homepage offers all three almirah widths with the correct initial counts', () => {
  const controls = [...html.matchAll(/<button\b[^>]*\bdata-width-filter="([^"]+)"[^>]*>[\s\S]*?<span class="filter-count"[^>]*>\s*(\d+)\s*<\/span>\s*<\/button>/g)];
  assert.deepEqual(controls.map(([, width, count]) => [width, Number(count)]), [['all', 12], ['36', 2], ['42', 4], ['48', 6]]);
  assert.ok(storage.every(([article]) => !article.includes('data-width=')));
});

test('the filters publish the initial result total and a clear control', () => {
  const controls = html.match(/<div class="filter-results">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(controls, 'filter results belong with the controls');
  assert.match(controls, /<p id="filter-status" role="status">12 models<\/p>/);
  assert.match(controls, /<button[^>]*\bhidden>Clear filters<\/button>/);
});

test('every almirah has two published WebP files and a link to its model page', async () => {
  for (const [article, id, , card] of almirahs) {
    const title = card.match(/<h3>([^<]+)<\/h3>/)[1];
    const link = card.match(/<a\b([^>]*\bdata-view-model\b[^>]*)>([^<]+)<\/a>/);
    assert.ok(link, `${id} needs a link that works without JavaScript`);
    assert.ok(link[1].includes(`href="/products/${id}/"`), id);
    assert.ok(article.includes(`data-interior-photo="/assets/${id}-inside.webp"`), id);
    assert.equal(link[2], 'View details', id);
    assert.ok(link[1].includes(`aria-label="View details — ${title}"`), id);
    assert.ok(card.includes(`src="/assets/${id}.webp"`), id);
    for (const file of [`${id}.webp`, `${id}-inside.webp`]) {
      await checkWebp(`assets/${file}`);
    }
  }
});

test('all almirahs use the printed catalogue dimensions, size entries and model codes', () => {
  const expected = {
    '36-hero': [36, 22, 78, '1150 A', 62],
    '36-king': [36, 22, 84, '1400 A', 72],
    '42-dressing': [42, 22, 78, '1700 B', 90],
    '42-hero': [42, 22, 78, '1300 A', 70],
    '42-hero-mirror': [42, 22, 78, '1550 A', 85],
    '42-king': [42, 22, 84, '1575 A', 80],
    '48-classic': [48, 25, 78, '2150 B', 100],
    '48-classic-five-door': [48, 22, 78, '1650 B', 85],
    '48-hero': [48, 22, 78, '1650 A', 80],
    '48-hero-mirror': [48, 22, 78, '1900 B', 95],
    '48-king': [48, 22, 84, '1875 A', 90],
    '48-king-mirror': [48, 22, 84, '2050 A', 100],
  };
  assert.equal(almirahs.length, Object.keys(expected).length);
  for (const [article, id, , card] of almirahs) {
    const [width, depth, height, code, suffix] = expected[id];
    const displayedSize = card.match(/<p class="product-size">([^<]+)<\/p>/)?.[1].replaceAll('&#39;', "'");
    assert.equal(displayedSize, `${width} × ${depth} × ${height}''`, id);
    assert.equal(article.match(/data-width="(\d+)"/)?.[1], String(width), id);
    assert.equal(article.match(/data-catalogue-code="([^"]+)"/)?.[1], code, id);
    assert.equal(article.match(/data-catalogue-size="([^"]+)"/)?.[1], `${width} × ${depth} × ${height} / ${suffix}`, id);
  }
});

test('the eight additional almirah photos from the catalogue are published', async () => {
  const expected = [
    '42-dressing', '42-hero', '42-hero-mirror', '42-king',
    '48-classic', '48-classic-five-door', '48-hero', '48-hero-mirror',
  ];
  const alternate = almirahs.filter(([article]) => article.includes('data-alternate-photo='));
  assert.deepEqual(alternate.map(([, id]) => id).sort(), expected);
  for (const [article, id] of alternate) {
    const path = article.match(/data-alternate-photo="([^"]+)"/)[1];
    assert.equal(path, `/assets/catalogue/${id}-alternate.webp`);
    assert.ok(article.includes('data-alternate-caption='), id);
    await checkWebp(path.slice(1));
  }
});

test('steel trunks and the six other catalogue products have original photos and functioning links', async () => {
  const expected = {
    'steel-trunk-1150-b': ['1150 B', '34 × 60 × 36 / 60'],
    'steel-trunk-1050-b': ['1050 B', '34 × 52 × 36 / 55'],
    'six-door-locker': [],
    'four-drawer-cabinet': [],
    'two-door-display-cabinet': [],
    'open-shelving-rack': [],
    'glass-door-storage-cabinet': [],
    'four-tier-display-cabinet': [],
  };
  assert.ok(html.includes('href="#other-storage"'));
  assert.equal(storage.length, Object.keys(expected).length);
  for (const [article, id, , card] of storage) {
    const path = `assets/catalogue/${id}.webp`;
    const [code, sizeEntry] = expected[id];
    assert.ok(card.includes(`src="/${path}"`), id);
    assert.ok(card.includes(`href="/products/${id}/" data-view-model`), id);
    assert.equal(article.match(/data-catalogue-code="([^"]+)"/)?.[1], code, id);
    assert.equal(article.match(/data-catalogue-size="([^"]+)"/)?.[1], sizeEntry, id);
    await checkWebp(path);
  }
});

test('services, showroom hours and contact links are available without JavaScript', () => {
  const services = html.match(/<section id="services"[^>]*>[\s\S]*?<\/section>/)?.[0];
  const collection = html.indexOf('<section id="collection"');
  const showroom = html.match(/<section id="showroom"[^>]*>[\s\S]*?<\/section>/)?.[0];
  const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  assert.ok(services && collection > html.indexOf(services), 'services come before the collection');
  assert.deepEqual([...services.matchAll(/<h3>([^<]+)<\/h3>/g)].map(([, heading]) => heading), [
    'Powder-coated steel almirahs', 'Custom orders', 'Wall fitting',
  ]);
  for (const section of [showroom, footer]) {
    assert.ok(section?.includes('<time datetime="10:00">10 am</time>–<time datetime="18:00">6 pm</time>'));
    assert.ok(section.includes('href="tel:+917017226298"'));
    assert.ok(section.includes('G9FH+55, Hind, Shamli'));
  }
  assert.ok(footer.includes('href="https://wa.me/917017226298"'));
  assert.ok(footer.includes('href="#services"'));
});

test('removed catalogue copy, cover figure and About link stay off the storefront', () => {
  assert.doesNotMatch(html, /Compare 12 almirahs by layout and size/);
  assert.doesNotMatch(html, /Almirah from the September 2025 catalogue cover/);
  assert.doesNotMatch(html, /<section id="about"|href="#about"/);
});

test('the shared navigation gives visitors access to the catalogue links', async () => {
  const categoryLinks = Object.keys(collections).map((slug) => `/collections/${slug}/`);
  const collection = html.match(/<section id="collection"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(collection);
  for (const path of ['', 'products/42-hero/', 'guides/steel-almirah/hi/']) {
    const page = path ? await read(`${path}index.html`) : html;
    const navigation = page.match(/<header class="site-header">[\s\S]*?<nav\b([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(navigation, path || 'homepage');
    const home = path ? '/' : '';
    const guide = path === 'guides/steel-almirah/hi/' ? guidePaths[1] : guidePaths[0];
    for (const href of [`${home}#collection`, guide, ...categoryLinks]) {
      assert.ok(navigation.includes(`href="${href}"`), `${path || 'homepage'} links to ${href}`);
    }
    if (!path) {
      assert.match(navigation, /href="\/collections\/steel-trunks-and-storage\/">Storage<\/a>/);
      const dropdown = navigation.match(/<details class="header-catalogue">([\s\S]*?)<\/details>/)?.[1];
      assert.ok(dropdown);
      assert.doesNotMatch(dropdown, /guides\/steel-almirah|steel-trunks-and-storage|other-storage/);
    }
  }
  for (const href of ['#other-storage', ...categoryLinks]) {
    assert.ok(!collection.includes(`href="${href}"`), `${href} belongs in the navigation`);
  }
});

test('the navbar logo links to the top on the homepage and returns home from other pages', async () => {
  assert.match(html, /<header class="site-header">\s*<div[^>]*>\s*<a class="brand" href="#top"/);
  assert.match(html, /<body id="top">/);
  const product = await read('products/42-hero/index.html');
  assert.match(product, /<header class="site-header">\s*<div[^>]*>\s*<a class="brand" href="\/"/);
});

test('every product has notes tied to the correct source catalogue page', () => {
  const expected = [
    ['42-hero', '42-king', '42-hero-mirror', '42-dressing'],
    ['48-hero', '48-hero-mirror', '48-king', '48-king-mirror'],
    ['48-classic-five-door', '48-classic', '36-hero', '36-king'],
  ].flat().map((id, index) => [id, index + 2]);
  expected.push(['steel-trunk-1150-b', 14], ['steel-trunk-1050-b', 14]);
  for (const [, id] of storage.filter(([, , categories]) => !matchesFilter(categories, 'trunk'))) {
    expected.push([id, 15]);
  }
  const pages = new Map(expected);
  const uniqueNotes = new Set();
  for (const [, id, , card] of cards) {
    const note = card.match(/<template data-catalogue-page="(\d+)">([^<]+)<\/template>/);
    assert.ok(note, `${id} has catalogue notes`);
    assert.equal(Number(note[1]), pages.get(id), id);
    assert.ok(note[2].trim().length > 30, id);
    uniqueNotes.add(note[2]);
  }
  assert.equal(uniqueNotes.size, 20);
});

test('the intro keeps its skip control and shows the manufacturing credentials', () => {
  const intro = html.match(/<button class="site-intro"[^>]*type="button"[^>]*aria-label="Skip intro"[^>]*hidden>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(intro, 'intro skip button');
  assert.match(intro, /<span class="intro-brand">\s*<img class="site-intro-logo"[^>]*>\s*<span class="intro-credentials"/);
  assert.match(intro, /<span class="intro-skip"[^>]*>Skip intro<\/span>\s*$/);
  assert.match(intro, /<img class="site-intro-logo" src="\/assets\/tulsi-logo.webp"/);
  assert.match(intro, /A VNA Industries Product[\s\S]*<span>Made in India<\/span>/);
  assert.match(intro, /<span>ISO certified company<\/span>/);
});

test('intro artwork is loaded on demand and has a smaller WebP for narrow screens', async () => {
  const template = html.match(/<template id="intro-artwork">([\s\S]*?)<\/template>/)?.[1];
  assert.ok(template, 'the artwork stays inert until the intro opens');
  const branch = template.match(/<img\b[^>]*\bclass="site-intro-branch"[^>]*>/)?.[0];
  assert.ok(branch, 'the template contains the branch image');
  const sources = branch.match(/srcset="([^"]+)"/)?.[1].split(/,\s*/) ?? [];
  assert.ok(sources.length >= 2, 'the browser can choose a branch image for its display');
  const sizes = await Promise.all(sources.map(async (source) => {
    const [path, width] = source.split(' ');
    return [parseInt(width, 10), await checkWebp(path.slice(1))];
  }));
  sizes.sort(([left], [right]) => left - right);
  assert.ok(sizes[0][1] < sizes.at(-1)[1] / 2, 'the smallest candidate uses less than half the data');
  assert.ok(sizes.at(-1)[1] < 70 * 1024, 'the largest decorative branch stays under 70 KB');
});

test('enquiry includes the full model name and the generic fallback', () => {
  assert.match(buildEnquiry('the Tulsi 48 Classic 5 Door almirah'), /Tulsi 48 Classic 5 Door/);
  assert.match(buildEnquiry(), /your steel almirahs/);
});

test('the storefront publishes the hero artwork and progressively enhances card previews', async () => {
  const hero = html.match(/<img\b[^>]*\bclass="hero-photo"[^>]*>/)?.[0] ?? '';
  assert.match(hero, /fetchpriority="high"/);
  const sources = hero.match(/srcset="([^"]+)"/)?.[1].split(/,\s*/) ?? [];
  assert.ok(sources.length >= 3, 'the browser can choose a hero image suited to its viewport');
  const imageSizes = [];
  for (const source of sources) {
    const [path, width] = source.split(' ');
    const relativePath = path.replace(/^\//, '');
    imageSizes.push([parseInt(width, 10), await checkWebp(relativePath)]);
  }
  imageSizes.sort(([left], [right]) => left - right);
  assert.ok(imageSizes[0][0] < 600 && imageSizes.at(-1)[0] === 1536);
  assert.ok(imageSizes[0][1] < imageSizes.at(-1)[1] / 2, 'the smallest hero candidate costs substantially less to download');
  const shareImage = new URL(html.match(/<meta property="og:image" content="([^"]+)">/)[1]);
  assert.ok(sources.includes(`${shareImage.pathname} 1200w`), 'the homepage shares the published hero image');
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="800">/);
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph'];
  assert.equal(graph.find((item) => item['@type'] === 'WebPage').primaryImageOfPage.contentUrl, shareImage.href);
  for (const file of ['nunito-sans.woff2', 'noto-sans-devanagari.woff2']) {
    const font = await readFile(new URL(`assets/${file}`, publish));
    assert.equal(font.toString('ascii', 0, 4), 'wOF2', file);
  }
  for (const [, id, , card] of almirahs) {
    assert.match(card, /<button[^>]*data-preview-photo[^>]*\bhidden\b/, id);
  }
});

test('the published files include storefront assets and consistent crawl URLs', async () => {
  const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    assert.equal(canonical, `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/`);
  }
  assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`));
  const store = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph'][1];
  assert.equal(store.url, canonical);
  assert.equal(store.logo, `${canonical}assets/tulsi-logo.webp`);
  assert.ok((await read('robots.txt')).includes(`Sitemap: ${canonical}sitemap.xml`));
  assert.ok((await read('sitemap.xml')).includes(`<loc>${canonical}</loc>`));
  const stylesheet = html.match(/<link rel="stylesheet" href="\/(_astro\/[^"]+\.css)"/)?.[1];
  const scripts = [...html.matchAll(/<script type="module" src="\/(_astro\/[^"]+\.js)"/g)].map(([, path]) => path);
  assert.ok(stylesheet, 'a built stylesheet is linked');
  assert.ok((await read(stylesheet)).includes('.site-intro'));
  assert.ok((await Promise.all(scripts.map(read))).some((script) => script.includes('introend')), 'a built storefront script is linked');
  for (const file of ['tulsi-logo.webp', 'tulsi-cover.webp', 'potted-tulsi.svg']) {
    assert.ok((await readFile(new URL(`assets/${file}`, publish))).length > 0);
  }
});

test('every model has a canonical page with unique metadata and a sitemap entry', async () => {
  const home = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  const sitemap = await read('sitemap.xml');
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  const expected = [home, `${home}catalogue/`, `${home}compare/`, ...cards.map(([, id]) => `${home}products/${id}/`),
    ...Object.keys(collections).map((id) => `${home}collections/${id}/`),
    ...guidePaths.map((path) => new URL(path, home).href)];
  assert.deepEqual(locations.slice().sort(), expected.sort());
  assert.match(sitemap, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  const sitemapEntries = new Map([...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)]
    .map(([, url, entry]) => [url, entry]));
  assert.match(html, /<meta name="robots" content="max-image-preview:large">/);

  const titles = new Set();
  const descriptions = new Set();
  for (const [, id, , card] of cards) {
    const canonical = `${home}products/${id}/`;
    const page = await read(`products/${id}/index.html`);
    const name = card.match(/<h[34]>([^<]+)<\/h[34]>/)[1];
    assert.ok(page.includes(`<link rel="canonical" href="${canonical}">`), id);
    assert.ok(page.includes(`<meta property="og:url" content="${canonical}">`), id);
    assert.ok(page.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1].includes(name), id);
    assert.match(page, /<nav[^>]+aria-label="Breadcrumb"/);
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    const breadcrumb = data['@graph'].find((entry) => entry['@type'] === 'BreadcrumbList');
    assert.equal(breadcrumb.itemListElement.at(-1).item, canonical);
    const gallery = page.split('<div class="product-detail-photos">')[1].split(/<section class="catalogue-page-models related-products"|<\/main>/)[0];
    const galleryImages = [...new Set([...gallery.matchAll(/<img\s+src="([^"]+)"/g)].map(([, src]) => new URL(src, home).href))];
    const imageUrls = [...sitemapEntries.get(canonical).matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(([, url]) => url);
    assert.deepEqual(imageUrls, galleryImages, id);
    for (const image of imageUrls) await checkWebp(new URL(image).pathname.slice(1));
    const itemPage = data['@graph'].find((entry) => entry['@type'] === 'ItemPage');
    assert.equal(itemPage.primaryImageOfPage.contentUrl, galleryImages[0], id);
    assert.match(page, /<meta name="robots" content="max-image-preview:large">/, id);
    titles.add(page.match(/<title>([^<]+)<\/title>/)?.[1]);
    descriptions.add(page.match(/<meta name="description" content="([^"]+)">/)?.[1]);
  }
  assert.ok(!titles.has(undefined) && titles.size === cards.length);
  assert.ok(!descriptions.has(undefined) && descriptions.size === cards.length);
});

test('collection pages list the correct products and link back from each model', async () => {
  const home = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  for (const [slug, category] of Object.entries(collections)) {
    const path = `/collections/${slug}/`;
    assert.ok(html.includes(`href="${path}"`), slug);
    const page = await read(`${path.slice(1)}index.html`);
    const canonical = new URL(path, home).href;
    assert.ok(page.includes(`<link rel="canonical" href="${canonical}">`), slug);
    const models = cards.filter(([, , categories]) => matchesFilter(categories, category));
    const expected = models.map(([, id]) => `/products/${id}/`);
    assert.deepEqual([...new Set([...page.matchAll(/href="(\/products\/[^"/]+\/)"/g)].map(([, href]) => href))], expected, slug);
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    const list = data['@graph'].find((entry) => entry['@type'] === 'ItemList');
    assert.deepEqual(list.itemListElement.map(({ url }) => url), expected.map((href) => new URL(href, home).href));
    for (const [, id] of models) {
      const modelPage = await read(`products/${id}/index.html`);
      assert.ok(modelPage.includes(`href="${path}"`), id);
      assert.match(page, /<img src="\/assets\//, slug);
    }
  }
});

test('the buying guides stay reachable through collections and their language switch', async () => {
  const home = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  const collection = await read('collections/two-door-steel-almirahs/index.html');
  assert.ok(collection.includes(`href="${guidePaths[0]}"`));
  const switchFont = await readFile(new URL('assets/noto-sans-devanagari-guide-link.woff2', publish));
  assert.equal(switchFont.toString('ascii', 0, 4), 'wOF2');
  assert.ok(switchFont.length < 8 * 1024, 'the language switch uses a small font subset');
  for (const [index, path] of guidePaths.entries()) {
    const page = await read(`${path.slice(1)}index.html`);
    assert.ok(page.includes(`<html lang="${index === 0 ? 'en-IN' : 'hi-IN'}">`));
    assert.ok(page.includes(`<link rel="canonical" href="${new URL(path, home)}">`));
    for (const [locale, alternate] of [['en-IN', guidePaths[0]], ['hi-IN', guidePaths[1]], ['x-default', guidePaths[0]]]) {
      assert.ok(page.includes(`<link rel="alternate" hreflang="${locale}" href="${new URL(alternate, home)}">`), path);
    }
    assert.ok(page.includes(`href="${guidePaths[1 - index]}"`), path);
  }
});

test('similar models appear once in the related product cards without JavaScript', async () => {
  for (const [id, expected] of [
    ['42-dressing', '48-classic'],
    ['steel-trunk-1150-b', 'steel-trunk-1050-b'],
    ['two-door-display-cabinet', 'glass-door-storage-cabinet'],
  ]) {
    const page = await read(`products/${id}/index.html`);
    const related = page.match(/<section class="catalogue-page-models related-products" aria-labelledby="related-models-heading">([\s\S]*?)<\/section>/)?.[1];
    assert.doesNotMatch(page, /class="related-models"/);
    assert.ok(related?.includes(`href="/products/${expected}/"`), id);
    assert.ok(!related.includes(`href="/products/${id}/"`), id);
  }
});
test('updated PDFs, section links, product detail links and shared showroom are published', async () => {
  const page = await read('catalogue/index.html');
  for (const file of ['interactive.pdf', 'offline.pdf']) {
    const pdf = await readFile(new URL(`catalogue/${file}`, publish));
    assert.equal(pdf.toString('ascii', 0, 4), '%PDF');
    assert.ok(page.includes(`href="/catalogue/${file}"`));
  }
  for (const pageNumber of [2, 3, 5, 9, 15, 16, 17]) {
    assert.ok(page.includes(`href="/catalogue/interactive.pdf#page=${pageNumber}"`));
  }
  for (const [, id] of cards) {
    const modelPage = await read(`products/${id}/index.html`);
    assert.match(modelPage, /href="\/catalogue\/interactive\.pdf#page=\d+"/);
    assert.ok(modelPage.includes('id="showroom"'));
    assert.ok(modelPage.includes('href="/compare/"'));
    assert.ok(modelPage.includes(`data-compare value="${id}"`));
  }
  for (const pagePath of ['catalogue/index.html', ...guidePaths.map(path => path.slice(1) + 'index.html'), ...Object.keys(collections).map(id => `collections/${id}/index.html`)]) {
    const markup = await read(pagePath);
    assert.ok(markup.includes('id="showroom"'), pagePath);
    assert.ok(markup.includes('maps.google.com/maps?'), pagePath);
  }
});

test('all product names, descriptions, notes and photos have Hindi translations', () => {
  for (const product of products) {
    for (const text of [product.name, product.type, product.description, product.catalogueNote, product.photo.alt, product.alternatePhoto?.caption].filter(Boolean)) {
      const translated = translateHindi(text);
      assert.notEqual(translated, text, product.id);
      assert.match(translated, /[\u0900-\u097f]/, product.id);
    }
  }
  assert.equal(translateHindi('5 models'), '5 मॉडल');
  assert.equal(translateHindi('2 of 3 selected'), '3 में से 2 चुने गए');
  assert.match(translateHindi('View in updated catalogue · Page 7 ↗'), /पृष्ठ 7/);
});

test('model galleries present a selected front thumbnail only when other photos exist', async () => {
  for (const product of products) {
    const page = await read(`products/${product.id}/index.html`);
    const choices = [...page.matchAll(/<a\b[^>]*\bdata-gallery-option\b[^>]*>/g)];
    const expected = product.interiorPhoto || product.alternatePhoto ? 1 + Number(Boolean(product.interiorPhoto)) + Number(Boolean(product.alternatePhoto)) : 0;
    assert.equal(choices.length, expected, product.id);
    if (expected) {
      assert.equal(choices.filter(([tag]) => tag.includes('aria-current="true"')).length, 1, product.id);
      assert.ok(choices[0][0].includes(`href="/${product.photo.src}"`), product.id);
    }
    assert.ok(page.includes('data-gallery-enlarge'), product.id);
  }
});

test('the shared comparison page and catalogue controls are available', async () => {
  const page = await read('compare/index.html');
  assert.ok(page.includes('data-comparison-page'));
  assert.ok(page.includes('id="compare-content"'));
  assert.ok(page.includes('id="compare-copy"'));
  assert.ok(page.includes('id="compare-share"'));
  assert.ok(html.includes('Search all products'));
  assert.ok(html.includes('data-feature-filter="drawers"'));
  for (const slug of Object.keys(collections)) {
    const markup = await read(`collections/${slug}/index.html`);
    assert.ok(markup.includes('class="filter-bar"'), slug);
  }
});

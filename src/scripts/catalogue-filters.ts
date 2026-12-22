import { matchesFilter } from '../lib/catalogue';
import { translateHindi } from '../data/hindi';

const filter = document.querySelector<HTMLElement>('.filter-bar');
if (filter) {
  const mode = filter.dataset.mode;
  const main = document.querySelector<HTMLElement>('main')!;
  const all = [...main.querySelectorAll<HTMLElement>('article.product')];
  const primary = mode === 'home' ? all.filter(product => !matchesFilter(product.dataset.categories || '', 'storage')) : all;
  const storageCards = mode === 'home' ? all.filter(product => matchesFilter(product.dataset.categories || '', 'storage')) : [];
  const storageSection = document.getElementById('other-storage');
  const storageGroups = [...document.querySelectorAll<HTMLElement>('.storage-group')];
  const search = filter.querySelector<HTMLInputElement>('input[type=search]')!;
  const status = filter.querySelector<HTMLElement>('#filter-status')!;
  const empty = main.querySelector<HTMLElement>('.filter-empty')!;
  const clear = filter.querySelector<HTMLButtonElement>('.filter-clear')!;
  const chips = filter.querySelector<HTMLElement>('.filter-active-chips')!;
  const options = filter.querySelector<HTMLDetailsElement>('.filter-options')!;
  const activeCount = filter.querySelector<HTMLElement>('.filter-active-count')!;
  const mobile = matchMedia('(max-width: 760px)');
  const groups = {
    style: [...filter.querySelectorAll<HTMLButtonElement>('[data-filter]')],
    width: [...filter.querySelectorAll<HTMLButtonElement>('[data-width-filter]')],
    feature: [...filter.querySelectorAll<HTMLButtonElement>('[data-feature-filter]')],
  };
  type Key = keyof typeof groups;
  const selected: Record<Key,string> = {style:'all',width:'all',feature:'all'};
  const value = (button: HTMLButtonElement, key: Key) => key === 'style' ? button.dataset.filter! : key === 'width' ? button.dataset.widthFilter! : button.dataset.featureFilter!;
  const keys = Object.keys(groups) as Key[];
  function restore() {
    const params = new URLSearchParams(location.search);
    for (const key of keys) {
      const candidate = params.get(key);
      selected[key] = groups[key].some(button => value(button,key) === candidate) ? candidate! : 'all';
    }
    search.value = params.get('q') || '';
  }
  function persist() {
    const url = new URL(location.href);
    for (const key of keys) {
      if (selected[key] === 'all') url.searchParams.delete(key);
      else url.searchParams.set(key,selected[key]);
    }
    const query = search.value.trim();
    if (query) url.searchParams.set('q',query); else url.searchParams.delete('q');
    history.replaceState(history.state,'',url);
  }
  function matches(product: HTMLElement, key: Key, option: string) {
    if (option === 'all') return true;
    if (key === 'style') return matchesFilter(product.dataset.categories || '',option);
    if (key === 'width') return product.dataset.width === option;
    return matchesFilter(product.dataset.features || '',option);
  }
  function searchMatches(product: HTMLElement) {
    const q = search.value.trim().toLocaleLowerCase();
    if (!q) return true;
    const values = [product.dataset.modelName, product.dataset.catalogueCode, product.dataset.modelType, product.dataset.modelDescription].filter((v):v is string => !!v);
    return values.some(v => v.toLocaleLowerCase().includes(q) || translateHindi(v).toLocaleLowerCase().includes(q));
  }
  function render() {
    const active = keys.filter(key=>selected[key] !== 'all');
    let primaryVisible = 0;
    for (const product of primary) {
      const visible = searchMatches(product) && keys.every(key=>matches(product,key,selected[key]));
      product.hidden = !visible;
      primaryVisible += Number(visible);
    }
    let storageVisible = 0;
    if (mode === 'home') {
      // Style, width and feature filters concern almirahs. A text search alone spans both ranges.
      const searching = Boolean(search.value.trim());
      for (const product of storageCards) {
        const visible = !searching || (!active.length && searchMatches(product));
        product.hidden = !visible;
        storageVisible += Number(visible);
      }
      storageGroups.forEach(group=>{group.hidden = ![...group.querySelectorAll<HTMLElement>('article.product')].some(card=>!card.hidden);});
      if (storageSection) storageSection.hidden = searching && storageVisible === 0;
    }
    for (const key of keys) {
      groups[key].forEach(button => {
        const option = value(button,key);
        button.setAttribute('aria-pressed',String(option===selected[key]));
        const count = primary.filter(card => searchMatches(card) && keys.every(k=>matches(card,k,k===key?option:selected[k]))).length;
        button.querySelector('.filter-count')!.textContent = String(count);
      });
    }
    const searchingAll = mode==='home' && Boolean(search.value.trim()) && active.length===0;
    const count = primaryVisible + (searchingAll ? storageVisible : 0);
    status.textContent = `${count} ${count===1?'model':'models'}`;
    empty.hidden = count > 0;
    clear.hidden = !active.length && !search.value;
    activeCount.textContent = active.length ? String(active.length) : '';
    chips.replaceChildren();
    for (const key of active) {
      const button = groups[key].find(b=>value(b,key)===selected[key])!;
      const chip = document.createElement('button');
      chip.type='button'; chip.className='active-filter-chip';
      const label = button.childNodes[0].textContent?.trim() || button.getAttribute('aria-label') || selected[key];
      chip.textContent = `${label} ×`;
      chip.addEventListener('click',()=>{selected[key]='all';persist();render();});
      chips.append(chip);
    }
    chips.hidden = !active.length;
  }
  function reset() { for(const key of keys) selected[key]='all';search.value='';persist();render(); }
  filter.addEventListener('click',event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-filter],[data-width-filter],[data-feature-filter]');
    if (!button) return;
    const key:Key = button.hasAttribute('data-filter')?'style':button.hasAttribute('data-width-filter')?'width':'feature';
    selected[key]=value(button,key);persist();render();
  });
  clear.addEventListener('click',reset);
  empty.querySelector('[data-reset-filters]')?.addEventListener('click',reset);
  search.addEventListener('input',()=>{persist();render();});
  window.addEventListener('popstate',()=>{restore();render();});
  window.addEventListener('pageshow',()=>{restore();render();});
  mobile.addEventListener('change',()=>{options.open=!mobile.matches;});
  options.open=!mobile.matches;
  restore(); render(); filter.hidden=false;
}

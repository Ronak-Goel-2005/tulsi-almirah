export {};
type Model = {id:string;name:string;type:string;photo:string;dimensions?:number[];storage:boolean;code?:string;description:string;features:string[];mirror:boolean;interior?:string;link:string;enquiry:string};
const models:Model[] = JSON.parse(document.getElementById('compare-data')!.textContent!);
const byId = new Map(models.map(model=>[model.id,model]));
const tray = document.querySelector<HTMLElement>('.compare-tray')!;
const count = document.getElementById('compare-count')!;
const compareLink = document.querySelector<HTMLAnchorElement>('#compare-open')!;
const comparison = document.querySelector<HTMLElement>('[data-comparison-page]');
const key = 'tulsi-compare-v1';

function valid(ids: unknown): string[] {
  return Array.isArray(ids) ? [...new Set(ids.filter((id):id is string=>typeof id==='string'&&byId.has(id)))].slice(0,3) : [];
}
let selected:string[]=[];
try { selected=valid(JSON.parse(localStorage.getItem(key)||'[]')); } catch {}
const incoming = new URLSearchParams(location.search).get('models');
if (comparison && incoming!==null) selected=valid(incoming.split(','));

function comparisonUrl() {
  const url=new URL('/compare/',location.origin);
  url.searchParams.set('models',selected.join(','));
  return url;
}
function sync() {
  document.querySelectorAll<HTMLInputElement>('[data-compare]').forEach(control=>{
    control.checked=selected.includes(control.value);
    control.disabled=!control.checked&&selected.length===3;
  });
  tray.hidden=!!comparison||selected.length===0;
  count.textContent=`${selected.length} of 3 selected`;
  compareLink.href=comparisonUrl().href;
  compareLink.setAttribute('aria-disabled',String(selected.length<2));
  try{localStorage.setItem(key,JSON.stringify(selected));} catch {}
  if(comparison) render();
}

function element<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string) {
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  return node;
}
function link(href:string,text:string,css?:string) {
  const a=element('a',text);a.href=href;if(css)a.className=css;return a;
}
function picture(src:string,alt:string) {const img=element('img');img.src=src;img.alt=alt;return img;}
function render() {
  const content=document.getElementById('compare-content')!;
  const empty=document.getElementById('comparison-empty')!;
  const actions=document.querySelector<HTMLElement>('.comparison-actions')!;
  const hint=document.querySelector<HTMLElement>('.comparison-scroll-hint')!;
  document.getElementById('comparison-count')!.textContent=`${selected.length} of 3 selected`;
  empty.hidden=selected.length>1;actions.hidden=!selected.length;hint.hidden=selected.length===0;
  content.hidden=selected.length===0;content.replaceChildren();
  history.replaceState(history.state,'',comparisonUrl());
  if(!selected.length)return;
  const active=selected.map(id=>byId.get(id)!);
  const table=element('table');table.className='comparison-table';
  const head=element('thead');const title=element('tr');
  const label=element('th','Model');label.scope='col';title.append(label);
  active.forEach(model=>{
    const cell=element('th');cell.scope='col';
    const modelLink=link(model.link,model.name,'comparison-model');
    modelLink.prepend(picture(model.photo,model.name));
    const remove=element('button','Remove');remove.type='button';remove.className='filter-clear';
    remove.addEventListener('click',()=>{selected=selected.filter(id=>id!==model.id);sync();});
    cell.append(modelLink,remove);title.append(cell);
  });
  head.append(title);table.append(head);
  const body=element('tbody');
  const row=(name:string,values:string[],difference=false)=>{
    const tr=element('tr');const key=element('th',name);key.scope='row';tr.append(key);
    if(difference&&new Set(values).size>1)tr.className='comparison-difference';
    values.forEach(v=>tr.append(element('td',v)));
    body.append(tr);
  };
  row('Style',active.map(m=>m.type),true);
  row('Dimensions',active.map(m=>m.dimensions?m.dimensions.join(' × ')+(m.storage?' (catalogue order)':' in'):'Ask showroom for dimensions'),true);
  if(active.every(m=>!m.storage)) {
    row('Width',active.map(m=>m.dimensions?`${m.dimensions[0]} inches`:'Ask showroom'),true);
    row('Depth',active.map(m=>m.dimensions?`${m.dimensions[1]} inches`:'Ask showroom'),true);
    row('Height',active.map(m=>m.dimensions?`${m.dimensions[2]} inches`:'Ask showroom'),true);
    row('Mirror',active.map(m=>m.mirror?'Yes':'No'),true);
    row('Drawers',active.map(m=>m.features.includes('drawers')?'Yes':'Not listed'),true);
    row('Upper storage',active.map(m=>m.features.includes('upper')?'Yes':'Not listed'),true);
  }
  row('Catalogue code',active.map(m=>m.code||'Ask showroom for code'));
  row('Description',active.map(m=>m.description));
  const interior=element('tr');const interiorLabel=element('th','Inside view');interiorLabel.scope='row';interior.append(interiorLabel);
  active.forEach(m=>{const cell=element('td');cell.append(m.interior?picture(m.interior,`${m.name} interior`):element('span','No interior photo available'));interior.append(cell);});
  body.append(interior);
  const actionRow=element('tr');const actionLabel=element('th','Enquiry');actionLabel.scope='row';actionRow.append(actionLabel);
  active.forEach(m=>{const td=element('td');td.append(link(m.enquiry,'Ask on WhatsApp','button button-green'));actionRow.append(td);});
  body.append(actionRow);table.append(body);content.append(table);
  (document.getElementById('compare-share') as HTMLAnchorElement).href=`https://wa.me/?text=${encodeURIComponent(comparisonUrl().href)}`;
}

document.addEventListener('change',event=>{
  const control=event.target;
  if(!(control instanceof HTMLInputElement)||!control.matches('[data-compare]'))return;
  selected=control.checked&&selected.length<3?[...new Set([...selected,control.value])]:selected.filter(id=>id!==control.value);
  sync();
});
compareLink.addEventListener('click',event=>{if(selected.length<2)event.preventDefault();});
document.getElementById('compare-clear')!.addEventListener('click',()=>{selected=[];sync();});
document.getElementById('comparison-clear')?.addEventListener('click',()=>{selected=[];sync();});
document.getElementById('compare-copy')?.addEventListener('click',async()=>{
  const feedback=document.getElementById('comparison-feedback')!;
  try {await navigator.clipboard.writeText(comparisonUrl().href);feedback.textContent='Comparison link copied';}
  catch {feedback.textContent=comparisonUrl().href;}
});
window.addEventListener('pageshow',()=>{if(!comparison){try{selected=valid(JSON.parse(localStorage.getItem(key)||'[]'));}catch{}sync();}});
sync();

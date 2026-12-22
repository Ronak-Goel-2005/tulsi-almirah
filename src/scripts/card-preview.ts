for (const product of document.querySelectorAll<HTMLElement>('.product[data-interior-photo]')) {
  const button = product.querySelector<HTMLButtonElement>('[data-preview-photo]');
  const status = product.querySelector<HTMLElement>('[data-photo-view]');
  const front = product.querySelector<HTMLImageElement>('.product-image img');
  if (!button || !front) continue;
  const stage = button.closest('.product-image')!;
  const interiorUrl = product.dataset.interiorPhoto!;
  const model = product.dataset.modelName!;
  let interior: HTMLImageElement | undefined;
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-busy') === 'true') return;
    if (!interior) {
      const photo = new Image();
      photo.alt = `Tulsi ${model} almirah, open view`;
      photo.className = 'product-interior';
      photo.setAttribute('aria-hidden','true');
      button.setAttribute('aria-busy','true');
      button.textContent = 'Loading…';
      try { photo.src=interiorUrl; await photo.decode(); }
      catch { button.textContent='Retry inside view'; return; }
      finally {button.removeAttribute('aria-busy');}
      interior=photo;front.after(photo);
    }
    const show = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed',String(show));
    button.textContent=show?'Front view':'Inside view';
    if (status) status.textContent = show ? 'Inside view' : 'Front view';
    front.setAttribute('aria-hidden',String(show));
    interior.setAttribute('aria-hidden',String(!show));
    stage.classList.toggle('show-interior',show);
  });
  button.hidden=false;
  if (status) status.hidden = false;
}

for (const product of document.querySelectorAll<HTMLElement>('.product[data-interior-photo]')) {
  const button = product.querySelector<HTMLButtonElement>('[data-preview-photo]');
  const front = product.querySelector<HTMLImageElement>('.product-image img');
  if (!button || !front) continue;
  const stage = button.closest('.product-image')!;
  const model = product.dataset.modelName!;
  let interior: HTMLImageElement | undefined;
  let pending: Promise<HTMLImageElement> | undefined;
  let hovered = false;
  let pinnedInside = false;
  let suppressHover = false;

  function wantsInside() {
    return pinnedInside || (hovered && !suppressHover);
  }

  function updateButton(label: string) {
    button!.textContent = label;
    button!.setAttribute('aria-label', `${label} — ${model}`);
  }

  function render() {
    const show = !!interior && wantsInside();
    stage.classList.toggle('show-interior', show);
    front!.setAttribute('aria-hidden', String(show));
    interior?.setAttribute('aria-hidden', String(!show));
    updateButton(show ? 'Front view' : 'Inside view');
  }

  async function update() {
    if (!wantsInside() || interior) {
      render();
      return;
    }
    if (!pending) {
      const photo = new Image();
      photo.alt = `Tulsi ${model} almirah, open view`;
      photo.className = 'product-interior';
      photo.setAttribute('aria-hidden', 'true');
      photo.decoding = 'async';
      photo.src = product.dataset.interiorPhoto!;
      pending = photo.decode().then(() => photo);
    }
    button!.setAttribute('aria-busy', 'true');
    updateButton('Loading…');
    try {
      const photo = await pending;
      if (!interior) {
        interior = photo;
        front!.after(photo);
      }
      render();
    } catch {
      pinnedInside = false;
      suppressHover = hovered;
      render();
      updateButton('Retry inside view');
    } finally {
      pending = undefined;
      button!.removeAttribute('aria-busy');
    }
  }

  // Hover is temporary. A deliberate toggle can keep the inside photo open or
  // switch back to the front even while the pointer remains on the card.
  product.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    if (!matchMedia('(any-hover: hover)').matches) return;
    hovered = true;
    void update();
  });
  product.addEventListener('pointerleave', () => {
    hovered = false;
    suppressHover = false;
    render();
  });
  button.addEventListener('click', () => {
    pinnedInside = !wantsInside();
    suppressHover = hovered && !pinnedInside;
    void update();
  });
  product.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !hovered || pinnedInside) return;
    suppressHover = true;
    render();
  });
  button.hidden = false;
}

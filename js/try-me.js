// Opens a "Try me" card in a window on the page. Without JavaScript the cards are ordinary links.
(() => {
  const cards = document.querySelectorAll('.try-card[data-pop]');
  if (!cards.length || typeof HTMLDialogElement !== 'function') return;
  const box = document.createElement('dialog');
  box.className = 'try-dialog';
  box.innerHTML = '<div class="try-bar"><strong></strong><a>Full page</a><button type="button">Close</button></div><iframe title=""></iframe>';
  document.body.append(box);
  const [title, full, close, frame] = ['strong', 'a', 'button', 'iframe'].map(s => box.querySelector(s));
  for (const card of cards) card.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const name = card.querySelector('strong').textContent;
    title.textContent = name; frame.title = name; full.href = card.href;
    full.hidden = card.dataset.pop === 'demo'; full.style.display = full.hidden ? 'none' : '';
    frame.src = card.href; box.showModal(); document.documentElement.style.overflow = 'hidden';
  });
  close.addEventListener('click', () => box.close());
  box.addEventListener('click', event => { if (event.target === box) box.close(); });
  box.addEventListener('close', () => { frame.src = 'about:blank'; document.documentElement.style.overflow = ''; });
})();

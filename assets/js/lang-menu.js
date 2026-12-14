// Language button (DE / EN): a <details> dropdown, styled like the Menu button.
// Opening and closing work without JS; this only closes it on outside click / Escape.
document.addEventListener('click', (e) => {
  document.querySelectorAll('details.lang-menu[open]').forEach((d) => {
    if (!d.contains(e.target)) d.removeAttribute('open');
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('details.lang-menu[open]').forEach((d) => d.removeAttribute('open'));
});

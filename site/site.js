// Goal picker, full-size flyers and the phone booking bar. Without JavaScript every program is simply listed.
{
  document.documentElement.classList.add('js');
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const pick = (tab, focus) => {
    tabs.forEach(t => {
      const on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panel.classList.toggle('on', on);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', t.id);
    });
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      pick(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  // links such as #forty or #kids open the goal that holds that program
  const fromHash = () => {
    const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    const goal = el && el.closest('.goal');
    if (!goal) return;
    pick(document.getElementById('t-' + goal.id.slice(2)));
    el.scrollIntoView({ inline: 'start' });
  };
  pick(tabs[0]);
  fromHash();
  addEventListener('hashchange', fromHash);

  const view = document.getElementById('view'), big = view.querySelector('img');
  document.querySelectorAll('.flyer,[data-flyer]').forEach(a => a.addEventListener('click', e => {
    if (!view.showModal) return;
    e.preventDefault();
    big.src = a.href;
    big.alt = a.dataset.flyer || a.querySelector('img').alt;
    view.showModal();
  }));
  view.addEventListener('click', e => { if (e.target !== big) view.close(); });

  const bar = document.querySelector('.bar');
  new IntersectionObserver(([x]) => bar.classList.toggle('show', !x.isIntersecting)).observe(document.querySelector('.hero'));
}

// Goal picker, full-size flyers and the phone booking bar. Without JavaScript every program is simply listed.
{
  document.documentElement.classList.add('js');
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const stack = document.querySelector('.stack'), pin = document.createElement('b');
  pin.className = 'pinned';
  stack.append(pin);
  const setPin = () => {
    const t = stack.querySelector('[aria-selected=true]');
    pin.style.top = t.offsetTop + t.offsetHeight / 2 - 25 + 'px'; // the picked plate sits 12px up
  };
  const pick = (tab, focus) => {
    tabs.forEach((t, i) => {
      t.classList.toggle('up', i <= tabs.indexOf(tab));
      const on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panel.classList.toggle('on', on);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', t.id);
    });
    setPin();
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const n = { ArrowDown: i + 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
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
    el.scrollIntoView();
  };
  pick(tabs[0]);
  fromHash();
  addEventListener('hashchange', fromHash);
  addEventListener('resize', setPin);
  document.fonts.ready.then(setPin);

  const view = document.getElementById('view'), big = view.querySelector('img');
  document.querySelectorAll('.flyer,[data-flyer]').forEach(a => a.addEventListener('click', e => {
    if (!view.showModal) return;
    e.preventDefault();
    big.src = a.href;
    big.alt = a.dataset.flyer || a.querySelector('img').alt;
    view.showModal();
  }));
  view.addEventListener('click', e => { if (e.target !== big) view.close(); });

  const menu = document.querySelector('.menu');
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
  menu.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); } });

  const bar = document.querySelector('.bar');
  new IntersectionObserver(([x]) => bar.classList.toggle('show', !x.isIntersecting)).observe(document.querySelector('.hero'));
}

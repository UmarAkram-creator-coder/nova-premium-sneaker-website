/* Color and size picker. The pick is remembered in this browser. */
{
  const WAYS = ['Street', 'Midnight', 'Beach'];
  const SIZES = [38, 39, 40, 41, 42, 43, 44, 45, 46, 47];
  const KEY = 'nova-pick';

  const $ = id => document.getElementById(id);
  const section = $('buy'), form = $('order'), photo = $('buy-img'), status = $('status');
  const hint = status.textContent;

  // Storage can be blocked (private mode), so both calls are guarded.
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const store = pick => { try { localStorage.setItem(KEY, JSON.stringify(pick)); return true; } catch { return false; } };

  const radio = (name, value) =>
    `<label><input type="radio" name="${name}" id="${name}-${value}" value="${value}" required><span>${value}</span></label>`;
  $('ways').innerHTML = WAYS.map(w => radio('color', w)).join('');
  $('sizes').innerHTML = SIZES.map(s => radio('size', s)).join('');

  const pick = { color: 'Street', size: '42', saved: false };
  const old = load();
  if (WAYS.includes(old.color)) pick.color = old.color;
  if (SIZES.includes(Number(old.size))) pick.size = String(old.size);
  pick.saved = old.saved === true;

  // One function draws the whole picker from `pick`.
  function render() {
    form.elements.color.value = pick.color;
    form.elements.size.value = pick.size;
    section.dataset.way = pick.color;
    photo.src = `img/${pick.color.toLowerCase()}.webp`;
    photo.alt = `Nova One in ${pick.color}`;
    $('save').textContent = pick.saved ? 'Saved' : `Save ${pick.color}, EU ${pick.size}`;
    status.textContent = pick.saved ? `${pick.color} in EU ${pick.size} is saved in this browser. Nothing is charged.` : hint;
  }

  function change(next) {
    Object.assign(pick, next, { saved: false });
    store(pick);
    render();
  }

  form.addEventListener('change', e => change({ [e.target.name]: e.target.value }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    pick.saved = true;                       // set it first, so the stored copy says saved too
    if (!store(pick)) pick.saved = false;
    render();
    if (!pick.saved) status.textContent = 'This browser is blocking storage, so your pick could not be saved.';
  });

  // "Choose Street" in the color section picks it here too.
  document.querySelectorAll('[data-pick]').forEach(a =>
    a.addEventListener('click', () => change({ color: a.dataset.pick })));

  render();
}

'use strict';

const zones = [
  { name: '欄杆邊', label: '光強・迎風', dry: 2 },
  { name: '樹影下', label: '散射光・少直曬', dry: 1 },
  { name: '內側角落', label: '柔和斜陽・背風', dry: 1 },
];
const plants = {
  geranium: { name: '天竺葵', mark: '🌺', goal: '想看花', needsSun: true, best: 2, finish: '開花', advice: '用斜陽避開最熱的西曬，也不正對風口。' },
  euonymus: { name: '白斑柾木', mark: '🌿', goal: '想讓暗角亮一點', best: 1, finish: '長出一叢白邊葉', advice: '樹影下的散射光，適合這盆觀葉植物。' },
  basil: { name: '甜羅勒', mark: '🌱', goal: '想種香草', needsSun: true, best: 2, finish: '可以摘香草葉', advice: '有斜陽又避風，小苗容易站穩。' },
  sedge: { name: '金葉莎草', mark: '🌾', goal: '想種亮色小草', best: 1, finish: '長出金色葉叢', advice: '選散射光處，留意盆土不要太快乾透。' },
};
const weather = [
  { name: '午後有柔和的光', dry: [0, 0, 0], hint: '天氣穩定，摸土後再決定要不要澆。' },
  { name: '下午有陣風', dry: [1, 0, 0], wind: true, hint: '欄杆邊的小苗可能被吹歪；可以移到背風處。' },
  { name: '夜裡會下雨', dry: [-4, -2, 0], hint: '欄杆邊、樹影下會淋到雨；內側角落仍要看盆土。' },
  { name: '西曬午後偏熱', dry: [1, 0, 1], hint: '欄杆邊和內側斜陽處會乾得比較快。' },
  { name: '雲多，風小', dry: [-1, 0, 0], hint: '土乾得慢；讓盆土稍微透透氣。' },
];
const key = 'aster-balcony-journal-v1';
const initial = () => ({ turn: 0, pots: [null, null, null], zone: 2, completed: false });
const matureAt = 7;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data || !Number.isSafeInteger(data.turn) || data.turn < 0 ||
        !Array.isArray(data.pots) || data.pots.length !== zones.length) return initial();
    const pots = data.pots.map(p => {
      if (!p || !Object.prototype.hasOwnProperty.call(plants, p.species)) return null;
      return {
        species: p.species,
        growth: Number.isSafeInteger(p.growth) ? Math.max(0, Math.min(matureAt, p.growth)) : 0,
        water: Number.isInteger(p.water) && p.water >= 0 && p.water <= 7 ? p.water : 4,
        stress: Number.isInteger(p.stress) && p.stress >= 0 && p.stress <= 3 ? p.stress : 0,
        picked: p.picked === true,
        cause: ['dry', 'wet', 'wind'].includes(p.cause) ? p.cause : '',
      };
    });
    return { turn: data.turn, pots, zone: zones[data.zone] && Number.isInteger(data.zone) ? data.zone : 2,
      completed: data.completed === true };
  } catch { return initial(); }
}

let state = load();
let species = 'geranium';
let method = 'seed';
let moving = false;
let feedback = '';
const panel = document.querySelector('#panel');
const buttons = [...document.querySelectorAll('.spot')];
const deskZones = [...document.querySelectorAll('[data-desk-zone]')];
const day = document.querySelector('#day');
const goal = document.querySelector('#goal');
const weatherLine = document.querySelector('#weather');
const next = document.querySelector('#advance');
const postcard = document.querySelector('#postcard');
const preview = document.querySelector('#card-preview');
const pot = () => state.pots[state.zone];
const currentWeather = () => weather[state.turn % weather.length];
const moisture = p => p.water <= 2 ? '偏乾' : p.water >= 6 ? '偏濕' : '微潤';
const projectedWater = (p, i) => p.water - zones[i].dry - currentWeather().dry[i];
const needsWater = (p, i) => projectedWater(p, i) <= 1;
const thriving = p => p && p.growth >= matureAt && p.stress === 0;
const planted = () => state.pots.filter(Boolean).length;
const settled = () => state.pots.filter(thriving).length;
const needsCare = {
  dry: '缺水了。先摸土，偏乾可補水。',
  wet: '盆土太濕了。先不澆，必要時挪到淋不到雨的內側。',
  wind: '小苗被風壓歪了。移到樹影下或內側，再讓它休息兩天。',
};

function stage(p) {
  if (!p.growth) return '剛播種';
  if (p.growth < 3) return '小苗';
  if (p.growth < 5) return '抽新葉';
  if (p.growth < matureAt) return p.species === 'geranium' ? '有花苞' : '正在長旺';
  return plants[p.species].finish;
}

function marker(p) {
  if (!p.growth) return '🪴';
  return p.growth < 5 ? '🌱' : plants[p.species].mark;
}

function render() {
  try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
  day.textContent = '第 ' + (state.turn * 2 + 1) + ' 天';
  const forecast = currentWeather();
  weatherLine.innerHTML = '<strong>未來兩天｜' + forecast.name + '</strong><span>' + forecast.hint + '</span>';
  const count = planted();
  goal.textContent = state.completed ? '✦ 陽台養成完成。可以做明信片，也可以繼續照顧。'
    : '已種 ' + count + '／3 盆 · 養成 ' + settled() + '／3 盆';
  goal.classList.toggle('complete', state.completed);
  buttons.forEach((button, i) => {
    const p = state.pots[i];
    button.setAttribute('aria-pressed', i === state.zone);
    deskZones[i].setAttribute('aria-pressed', i === state.zone);
    button.classList.toggle('destination', moving && i !== state.zone);
    button.innerHTML = (p ? '<span class="pot-mark" aria-hidden="true">' + marker(p) + '</span>' : '') +
      '<strong>' + zones[i].name + '</strong><small>' +
      (p ? plants[p.species].name + '・' + (p.stress ? '待恢復' : stage(p)) : zones[i].label) + '</small>';
    button.setAttribute('aria-label', zones[i].name + '，' + (p ? plants[p.species].name + '，' + stage(p) : zones[i].label));
  });
  const p = pot();
  if (p) {
    const info = plants[p.species];
    panel.innerHTML = '<h3>' + info.name + '</h3><p>' + zones[state.zone].name + '｜' + zones[state.zone].label +
      '</p><div class="readings"><span>' + stage(p) + '</span><span>盆土' + moisture(p) +
      '</span>' + (p.stress ? '<span>待恢復</span>' : '') + '</div><div class="choices"><button type="button" class="plant-action" data-action="touch">摸摸盆土</button>' +
      '<button type="button" class="plant-action" data-action="water">澆水</button>' +
      '<button type="button" class="plant-action" data-action="move" aria-expanded="' + moving + '">' +
      (moving ? '取消挪盆' : '挪盆／交換') + '</button>' +
      (p.species === 'basil' && thriving(p) && !p.picked
        ? '<button type="button" class="plant-action" data-action="pick">摘一小把羅勒</button>' : '') + '</div>' +
      (p.picked ? '<p>已從這盆採下一小把香草。</p>' : '') +
      (moving ? '<div class="choices move-targets" aria-label="選要挪去的盆位">' + zones.map((zone, i) => i === state.zone ? '' :
        '<button type="button" class="plant-action" data-target="' + i + '">' +
        (state.pots[i] ? '交換到' : '移到') + zone.name + '</button>').join('') + '</div>' : '') +
      (p.stress ? '<p class="care-note">' + (needsCare[p.cause] || '檢查盆土和風，再留兩天恢復。') + '</p>' : '');
  } else {
    const info = plants[species];
    panel.innerHTML = '<h3>在' + zones[state.zone].name + '種一盆</h3><p>' + zones[state.zone].label +
      '</p><div class="plant-list" aria-label="選擇植物">' + Object.entries(plants).map(([id, plant]) =>
        '<button type="button" class="plant-choice" data-species="' + id + '" aria-pressed="' + (species === id) + '"><span>' +
        plant.mark + '　' + plant.name + '</span><small>' + plant.goal + '</small></button>').join('') +
      '</div><p class="plant-tip">建議放在' + zones[info.best].name + '。' + info.advice + '</p>' +
      '<div class="choices"><button type="button" class="plant-action" data-method="seed" aria-pressed="' + (method === 'seed') +
      '">播種</button><button type="button" class="plant-action" data-method="seedling" aria-pressed="' + (method === 'seedling') +
      '">種小苗</button><button type="button" class="primary" data-action="plant">種下去</button></div>' +
      '<p>' + (method === 'seed' ? '從一顆種子開始，看它慢慢發芽。' : '跳過發芽，從照顧已有葉子的小苗開始。') + '</p>';
  }
  document.querySelector('#feedback').textContent = feedback || (
    count ? '照顧好盆栽後，按「觀察兩天後」看它們一起長大。' : '點照片上的盆位，再選一種植物。');
  next.disabled = count === 0;
  postcard.disabled = count === 0;
}

function chooseZone(i) {
  if (moving && i !== state.zone) {
    const other = state.pots[i];
    const current = pot();
    state.pots[state.zone] = other;
    state.pots[i] = current;
    feedback = (other ? '兩盆已交換位置。' : '已挪到' + zones[i].name + '。') +
      (plants[current.species].best === i ? plants[current.species].advice : '接下來觀察這裡的風和盆土。');
  } else {
    feedback = state.pots[i] ? '看看這一盆今天需要什麼。' : '這裡有空位，可以種一盆。';
  }
  state.zone = i;
  moving = false;
  render();
}

buttons.forEach((button, i) => button.addEventListener('click', () => {
  chooseZone(i);
  if (window.matchMedia('(max-width: 760px)').matches) {
    deskZones[i].focus({ preventScroll: true });
    document.querySelector('#care-desk').scrollIntoView({ block: 'start' });
  }
}));
deskZones.forEach((button, i) => button.addEventListener('click', () => chooseZone(i)));
panel.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { action, species: choice, method: planting, target } = button.dataset;
  if (target !== undefined) {
    chooseZone(Number(target));
    panel.querySelector('[data-action="move"]').focus();
    return;
  }
  if (choice) species = choice;
  if (planting) method = planting;
  if (action === 'plant' && !pot()) {
    const info = plants[species];
    state.pots[state.zone] = { species, growth: method === 'seed' ? 0 : 2, water: 4, stress: 0, cause: '' };
    feedback = (method === 'seed' ? '種子埋好了。' : '小苗換好盆了。') +
      (info.best === state.zone ? info.advice : '先觀察，也可以挪到' + zones[info.best].name + '。') +
      (planted() < 3 ? '可以照顧它，或點另一個空位繼續種。' : '三盆都種好了，接下來照顧到養成。');
  }
  if (action === 'touch' && pot()) {
    const plant = pot();
    feedback = '摸起來' + moisture(plant) + '。' +
      (needsWater(plant, state.zone) ? '照這兩天的天氣，現在可以補水。' : '這兩天先不用澆，讓盆土透透氣。');
  }
  if (action === 'water' && pot()) {
    const plant = pot();
    if (!needsWater(plant, state.zone)) feedback = '看過盆土和天氣了，這兩天先不用澆。';
    else {
      plant.water = 5;
      feedback = '補好水了，讓根慢慢吸收。';
    }
  }
  if (action === 'pick' && pot()?.species === 'basil' && thriving(pot()) && !pot().picked) {
    pot().picked = true;
    feedback = '摘下一小把甜羅勒。留著其餘的葉子，讓這一盆繼續長。';
  }
  if (action === 'move' && pot()) {
    moving = !moving;
    feedback = moving ? '選一個不同的盆位：空位直接挪，有盆就互換。' : '先留在原位。';
  }
  render();
  if (action === 'plant' || action === 'pick') panel.querySelector('[data-action="touch"]')?.focus();
  else if (choice) panel.querySelector('[data-species="' + choice + '"]').focus();
  else if (planting) panel.querySelector('[data-method="' + planting + '"]').focus();
  else if (action) panel.querySelector('[data-action="' + action + '"]')?.focus();
});

next.addEventListener('click', () => {
  const condition = currentWeather();
  const changes = [];
  state.pots.forEach((p, i) => {
    if (!p) return;
    const info = plants[p.species];
    const label = zones[i].name + '的' + info.name;
    const before = stage(p);
    const wasStressed = p.stress > 0;
    const windswept = i === 0 && condition.wind && p.growth > 0 && p.growth < 5;
    p.water = Math.max(0, Math.min(7, p.water - zones[i].dry - condition.dry[i]));
    p.cause = windswept ? 'wind' : p.water === 0 ? 'dry' : p.water >= 6 ? 'wet' : '';
    if (p.cause) {
      p.stress = Math.min(3, p.stress + 1);
      changes.push(label + '：' + needsCare[p.cause]);
      return;
    }
    p.stress = Math.max(0, p.stress - 1);
    const shortOnLight = info.needsSun && i === 1 && p.growth >= 4 && p.growth < matureAt;
    if (!p.stress && !shortOnLight) p.growth = Math.min(matureAt, p.growth + (i === info.best ? 2 : 1));
    if (p.stress) changes.push(label + '：還在恢復，再給它一點時間。');
    else if (wasStressed || stage(p) !== before) changes.push(label + '：' + (wasStressed ? '恢復了，' : '') + stage(p) + '。');
    if (!p.stress && shortOnLight) changes.push(label + '：樹影下光線不夠，換到斜陽處才能繼續養成。');
  });
  state.turn += 1;
  moving = false;
  if (!state.completed && settled() === zones.length) {
    state.completed = true;
    feedback = '三盆都養成了！來做一張陽台明信片，留下現在的樣子。';
  } else {
    feedback = changes.join(' ') || '兩天過去了。留意新的天氣，或讓它安靜地再長一會兒。';
  }
  render();
});

document.querySelector('#reset').addEventListener('click', () => {
  if (planted() && !window.confirm('重新開始會清掉目前的陽台，要繼續嗎？')) return;
  state = initial();
  moving = false;
  species = 'geranium';
  method = 'seed';
  feedback = '重新開始了。先替第一盆植物選個家。';
  render();
});

postcard.addEventListener('click', async () => {
  const image = document.querySelector('.board img');
  try {
    if (!image.complete || !image.naturalWidth) await image.decode();
    const canvas = document.querySelector('#card-art');
    canvas.width = 1080;
    canvas.height = 880;
    const c = canvas.getContext('2d');
    c.fillStyle = '#f6f0db';
    c.fillRect(0, 0, 1080, 880);
    const cropHeight = Math.min(image.naturalHeight, image.naturalWidth * 475 / 984);
    c.drawImage(image, 0, (image.naturalHeight - cropHeight) * .64, image.naturalWidth, cropHeight, 48, 45, 984, 475);
    c.fillStyle = '#22382d';
    c.font = 'bold 61px serif';
    c.fillText('風來，花開', 48, 615);
    c.font = '29px sans-serif';
    c.fillText('十五樓陽台日記 · ' + day.textContent, 52, 672);
    const pins = [[.22, .35], [.71, .56], [.27, .77]];
    state.pots.forEach((p, i) => {
      if (!p) return;
      const [px, py] = pins[i];
      const x = 48 + px * 984;
      const y = 45 + py * 475;
      c.fillStyle = '#f6f0db';
      c.beginPath();
      c.arc(x, y, 38, 0, Math.PI * 2);
      c.fill();
      c.font = '42px sans-serif';
      c.textAlign = 'center';
      c.fillText(marker(p), x, y + 15);
      c.textAlign = 'left';
    });
    let row = 0;
    state.pots.forEach((p, i) => {
      if (!p) return;
      c.fillStyle = '#22382d';
      c.font = '27px sans-serif';
      c.fillText(zones[i].name + '｜' + plants[p.species].name + '・' + stage(p) + (p.stress ? '（待恢復）' : '') + (p.picked ? '｜已採收' : ''), 52, 733 + row * 48);
      row++;
    });
    document.querySelector('#card-download').href = canvas.toDataURL('image/png');
    preview.showModal();
  } catch {
    feedback = '這個瀏覽器沒能建立明信片，請用 Safari 或 Chrome 開啟網站後再試。';
    render();
  }
});

render();

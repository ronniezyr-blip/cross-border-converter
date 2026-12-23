const categories = {
  length: {
    name: '长度', icon: '↔', description: '支持毫米、厘米、米、英寸、英尺等常用单位，适用于商品尺寸、包装尺寸等跨境场景。',
    base: 'm', units: {
      mm: { name: '毫米', symbol: 'mm', factor: 0.001 }, cm: { name: '厘米', symbol: 'cm', factor: 0.01 },
      m: { name: '米', symbol: 'm', factor: 1 }, km: { name: '千米', symbol: 'km', factor: 1000 },
      in: { name: '英寸', symbol: 'in', factor: 0.0254 }, ft: { name: '英尺', symbol: 'ft', factor: 0.3048 },
      yd: { name: '码', symbol: 'yd', factor: 0.9144 }, mi: { name: '英里', symbol: 'mi', factor: 1609.344 }
    }, defaults: ['cm', 'in'], quick: [[1,'in','cm'],[1,'ft','cm'],[1,'ft','in'],[1,'m','in'],[1,'cm','in']]
  },
  weight: {
    name: '重量', icon: '⚖', description: '支持克、千克、盎司、磅等常用单位，适用于商品重量和物流计费。',
    base: 'kg', units: {
      g: { name: '克', symbol: 'g', factor: 0.001 }, kg: { name: '千克', symbol: 'kg', factor: 1 },
      jin: { name: '市斤', symbol: '斤', factor: 0.5 }, oz: { name: '盎司', symbol: 'oz', factor: 0.028349523125 },
      lb: { name: '磅', symbol: 'lb', factor: 0.45359237 }, ton: { name: '公吨', symbol: 't', factor: 1000 }
    }, defaults: ['kg', 'lb'], quick: [[1,'kg','lb'],[1,'lb','kg'],[1,'oz','g'],[500,'g','lb'],[1,'jin','lb']]
  },
  volume: {
    name: '容量', icon: '◫', description: '支持毫升、升、美制液体盎司、杯和加仑，适用于液体商品与包装容量。',
    base: 'ml', units: {
      ml: { name: '毫升', symbol: 'mL', factor: 1 }, l: { name: '升', symbol: 'L', factor: 1000 },
      floz: { name: '美制液体盎司', symbol: 'fl oz', factor: 29.5735295625 }, cup: { name: '美制杯', symbol: 'cup', factor: 236.5882365 },
      pt: { name: '美制品脱', symbol: 'pt', factor: 473.176473 }, qt: { name: '美制夸脱', symbol: 'qt', factor: 946.352946 },
      gal: { name: '美制加仑', symbol: 'gal', factor: 3785.411784 }
    }, defaults: ['l', 'floz'], quick: [[1,'l','floz'],[100,'ml','floz'],[1,'cup','ml'],[1,'gal','l'],[16,'floz','ml']]
  },
  currency: {
    name: '金额', icon: '¥', description: '按你手动设置的汇率换算人民币与美元，结果仅供报价和成本估算参考。',
    units: { cny: { name: '人民币', symbol: 'CNY' }, usd: { name: '美元', symbol: 'USD' } },
    defaults: ['cny', 'usd'], quick: [[100,'cny','usd'],[10,'usd','cny'],[50,'usd','cny'],[500,'cny','usd'],[100,'usd','cny']]
  },
  shipping: {
    name: '体积重', icon: '▣', description: '输入任意长度单位的长、宽、高，换算美国尺寸与体积，并计算物流体积重和计费方式。', special: true
  }
};

const $ = (selector) => document.querySelector(selector);
const tabs = $('.category-tabs');
const amount = $('#amount');
const fromUnit = $('#fromUnit');
const toUnit = $('#toUnit');
const result = $('#result');
const rateInput = $('#exchangeRate');
let activeCategory = 'length';
let history = JSON.parse(localStorage.getItem('crossBorderHistory') || '[]');
let recordTimer;

function formatNumber(value) {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const maxDigits = abs >= 1000 ? 2 : abs >= 1 ? 4 : 6;
  return new Intl.NumberFormat('zh-CN', { maximumFractionDigits: maxDigits }).format(value);
}

function convert(value, from, to, categoryKey = activeCategory) {
  if (!Number.isFinite(value)) return NaN;
  if (categoryKey === 'currency') {
    const rate = Number(rateInput.value) || 0;
    if (!rate) return NaN;
    if (from === to) return value;
    return from === 'usd' ? value * rate : value / rate;
  }
  const units = categories[categoryKey].units;
  return value * units[from].factor / units[to].factor;
}

function unitText(key, categoryKey = activeCategory) {
  const unit = categories[categoryKey].units[key];
  return `${unit.name} (${unit.symbol})`;
}

function formatPoundsAndOunces(value, from) {
  const poundsTotal = convert(value, from, 'lb', 'weight');
  if (!Number.isFinite(poundsTotal)) return '';
  const sign = poundsTotal < 0 ? '-' : '';
  const absolutePounds = Math.abs(poundsTotal);
  let pounds = Math.floor(absolutePounds);
  let ounces = Math.round((absolutePounds - pounds) * 16 * 100) / 100;
  if (ounces === 16) { pounds += 1; ounces = 0; }
  return `${sign}${pounds} 磅 ${formatNumber(ounces)} 盎司`;
}

function renderTabs() {
  tabs.innerHTML = Object.entries(categories).map(([key, cat]) => `
    <button type="button" class="category-tab ${key === activeCategory ? 'active' : ''}" data-category="${key}">
      <span class="category-icon" aria-hidden="true">${cat.icon}</span><span>${cat.name}</span>
    </button>`).join('');
}

function renderUnits(reset = false) {
  const cat = categories[activeCategory];
  const oldFrom = fromUnit.value;
  const oldTo = toUnit.value;
  const options = Object.entries(cat.units).map(([key, u]) => `<option value="${key}">${u.name} (${u.symbol})</option>`).join('');
  fromUnit.innerHTML = options; toUnit.innerHTML = options;
  const valid = (key) => Object.hasOwn(cat.units, key);
  fromUnit.value = !reset && valid(oldFrom) ? oldFrom : cat.defaults[0];
  toUnit.value = !reset && valid(oldTo) ? oldTo : cat.defaults[1];
  $('#categoryDescription').textContent = cat.description;
  $('#ratePanel').hidden = activeCategory !== 'currency';
  $('#quickLabel').textContent = `${cat.name}常用组合`;
}

const dimensionUnitKeys = Object.keys(categories.length.units);

function dimensionOptions(selected = 'cm') {
  return dimensionUnitKeys.map(key => {
    const unit = categories.length.units[key];
    return `<option value="${key}" ${key === selected ? 'selected' : ''}>${unit.name} (${unit.symbol})</option>`;
  }).join('');
}

function buildDimensionInputs(containerId, prefix) {
  const names = [['length','长'], ['width','宽'], ['height','高']];
  $(containerId).innerHTML = names.map(([key, label]) => `<div class="dimension-field">
    <label for="${prefix}-${key}">${label}</label>
    <div class="value-unit-pair"><input id="${prefix}-${key}" data-dimension="${prefix}" type="number" inputmode="decimal" min="0" step="any" placeholder="输入${label}" /><select id="${prefix}-${key}-unit" data-dimension="${prefix}" aria-label="${label}单位">${dimensionOptions()}</select></div>
  </div>`).join('');
}

function lengthToCm(value, unit) {
  return convert(value, unit, 'cm', 'length');
}

function getDimensions(prefix) {
  return ['length','width','height'].map(key => ({
    value: Number($(`#${prefix}-${key}`).value),
    raw: $(`#${prefix}-${key}`).value,
    unit: $(`#${prefix}-${key}-unit`).value
  }));
}

function calculateUsVolume() {
  const dims = getDimensions('volume');
  if (dims.some(d => d.raw === '' || !Number.isFinite(d.value) || d.value < 0)) {
    $('#usDimensions').textContent = '—'; $('#usVolume').textContent = '—'; $('#usVolumeFeet').textContent = '请输入完整尺寸'; return;
  }
  const inches = dims.map(d => convert(d.value, d.unit, 'in', 'length'));
  const cubicInches = inches.reduce((total, value) => total * value, 1);
  $('#usDimensions').textContent = inches.map(formatNumber).join(' × ') + ' in';
  $('#usVolume').textContent = `${formatNumber(cubicInches)} in³`;
  $('#usVolumeFeet').textContent = `${formatNumber(cubicInches / 1728)} ft³（立方英尺）`;
}

function calculateVolumetricWeight() {
  const dims = getDimensions('weight');
  const divisor = Number($('#divisor').value);
  const complete = !dims.some(d => d.raw === '' || !Number.isFinite(d.value) || d.value < 0) && Number.isFinite(divisor) && divisor > 0;
  if (!complete) {
    $('#volumetricWeight').textContent = '—'; $('#normalizedDimensions').textContent = '请输入完整尺寸和有效参数';
    $('#weightDifference').textContent = '—'; $('#weightDifferenceNote').textContent = '请先填写完整尺寸和参数'; setVerdict('neutral', '填写完整数据后显示计费判断'); calculateFreight(); return;
  }
  const cm = dims.map(d => lengthToCm(d.value, d.unit));
  const resultA = cm.reduce((total, value) => total * value, 1) / divisor;
  $('#volumetricWeight').textContent = `${formatNumber(resultA)} kg`;
  $('#normalizedDimensions').textContent = `${cm.map(formatNumber).join(' × ')} cm ÷ ${formatNumber(divisor)}`;
  const weightInput = $('#actualWeight');
  if (weightInput.value === '') {
    $('#weightDifference').textContent = '—'; $('#weightDifferenceNote').textContent = '未填写实际重量时不计算'; setVerdict('neutral', '已得到体积重；填写实际重量后可判断计费方式'); calculateFreight(resultA); return;
  }
  const actualValue = Number(weightInput.value);
  if (!Number.isFinite(actualValue) || actualValue < 0) {
    $('#weightDifference').textContent = '—'; $('#weightDifferenceNote').textContent = '实际重量必须为有效的非负数'; setVerdict('neutral', '请输入有效的实际重量'); calculateFreight(resultA); return;
  }
  const actualKg = convert(actualValue, $('#actualWeightUnit').value, 'kg', 'weight');
  const difference = resultA - actualKg;
  $('#weightDifference').textContent = `${formatNumber(difference)} kg`;
  $('#weightDifferenceNote').textContent = `${formatNumber(resultA)} kg − ${formatNumber(actualKg)} kg`;
  if (difference > 0.0000001) setVerdict('volume', `按体积计算，还可以增加 ${formatNumber(difference)} kg 重量`);
  else if (difference < -0.0000001) setVerdict('weight', '按重量计算');
  else setVerdict('equal', '体积重与实际重量相同');
  calculateFreight(resultA, actualKg);
}

function calculateFreight(resultA, actualKg) {
  const price = Number($('#freightPrice').value);
  if (!Number.isFinite(resultA) || !Number.isFinite(actualKg)) {
    $('#freightCost').textContent = '—';
    $('#freightFormula').textContent = '请先填写完整尺寸、实际重量和运费单价';
    return;
  }
  if ($('#freightPrice').value === '' || !Number.isFinite(price) || price < 0) {
    $('#freightCost').textContent = '—';
    $('#freightFormula').textContent = '请输入有效的运费单价';
    return;
  }
  const useVolume = resultA > actualKg;
  const equal = Math.abs(resultA - actualKg) <= 0.0000001;
  const chargeableWeight = Math.max(resultA, actualKg);
  const priceUnit = $('#freightPriceUnit').value;
  const priceQuantity = priceUnit === '100g' ? chargeableWeight * 10 : chargeableWeight;
  const cost = priceQuantity * price;
  const basis = equal ? '体积重与实际重量相同' : useVolume ? '按体积重计费' : '按实际重量计费';
  const unitLabel = priceUnit === '100g' ? '100g' : 'kg';
  $('#freightCost').textContent = `¥${formatNumber(cost)}`;
  $('#freightFormula').textContent = `${basis}：${formatNumber(chargeableWeight)} kg × ${formatNumber(price)} 元/${unitLabel}${priceUnit === '100g' ? ` × 10` : ''}`;
}

function setVerdict(type, text) {
  const verdict = $('#shippingVerdict');
  verdict.className = `shipping-verdict ${type}`; verdict.textContent = text;
}

function updateResult(shouldRecord = false) {
  const value = Number(amount.value);
  const converted = convert(value, fromUnit.value, toUnit.value);
  const symbol = categories[activeCategory].units[toUnit.value].symbol;
  result.textContent = `${formatNumber(converted)} ${symbol}`;
  const oneForward = convert(1, fromUnit.value, toUnit.value);
  const oneBack = convert(1, toUnit.value, fromUnit.value);
  $('#relationship').textContent = `换算关系：1 ${unitText(fromUnit.value)} = ${formatNumber(oneForward)} ${unitText(toUnit.value)} ｜ 1 ${unitText(toUnit.value)} = ${formatNumber(oneBack)} ${unitText(fromUnit.value)}`;
  const compoundResult = $('#compoundResult');
  const showCompound = activeCategory === 'weight' && ['g', 'kg'].includes(fromUnit.value) && Number.isFinite(value);
  compoundResult.hidden = !showCompound;
  compoundResult.textContent = showCompound ? `英美常用写法：${formatNumber(value)} ${categories.weight.units[fromUnit.value].symbol} = ${formatPoundsAndOunces(value, fromUnit.value)}` : '';
  if (shouldRecord && Number.isFinite(value) && Number.isFinite(converted)) scheduleHistory(value, converted);
}

function renderQuick() {
  const cat = categories[activeCategory];
  $('#quickList').innerHTML = cat.quick.map(([value, from, to]) => {
    const converted = convert(value, from, to);
    return `<div class="quick-row">
      <span class="quick-value">${formatNumber(value)} ${unitText(from, activeCategory)}</span>
      <span class="quick-equals">=</span>
      <span class="quick-value">${formatNumber(converted)} ${unitText(to, activeCategory)}</span>
      <button class="use-button" type="button" data-value="${value}" data-from="${from}" data-to="${to}">一键使用</button>
    </div>`;
  }).join('');
}

function scheduleHistory(value, converted) {
  clearTimeout(recordTimer);
  recordTimer = setTimeout(() => {
    const from = categories[activeCategory].units[fromUnit.value].symbol;
    const to = categories[activeCategory].units[toUnit.value].symbol;
    const rate = activeCategory === 'currency' ? `（汇率 ${Number(rateInput.value).toFixed(4)}）` : '';
    const expression = `${formatNumber(value)} ${from} → ${formatNumber(converted)} ${to} ${rate}`.trim();
    if (history[0]?.expression === expression) return;
    history.unshift({ expression, time: new Date().toLocaleString('zh-CN', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' }) });
    history = history.slice(0, 8);
    localStorage.setItem('crossBorderHistory', JSON.stringify(history));
    renderHistory();
  }, 550);
}

function renderHistory() {
  $('#historyList').innerHTML = history.length ? history.map(item => `<div class="history-row"><span class="history-expression">${item.expression}</span><span class="history-time">${item.time}</span></div>`).join('') : '<div class="empty">完成一次换算后，记录会显示在这里</div>';
}

function selectCategory(key) {
  activeCategory = key;
  renderTabs();
  const isShipping = key === 'shipping';
  $('#standardConverter').hidden = isShipping;
  $('#shippingTools').hidden = !isShipping;
  $('#standardLower').hidden = isShipping;
  $('#categoryDescription').textContent = categories[key].description;
  if (isShipping) { $('#ratePanel').hidden = true; calculateUsVolume(); calculateVolumetricWeight(); return; }
  renderUnits(true); renderQuick(); updateResult(false);
}

tabs.addEventListener('click', e => { const button = e.target.closest('[data-category]'); if (button) selectCategory(button.dataset.category); });
[amount, fromUnit, toUnit].forEach(el => el.addEventListener('input', () => updateResult(true)));
rateInput.addEventListener('input', () => { localStorage.setItem('crossBorderRate', rateInput.value); updateResult(true); renderQuick(); });
$('#swapButton').addEventListener('click', () => { [fromUnit.value, toUnit.value] = [toUnit.value, fromUnit.value]; updateResult(true); });
$('#quickList').addEventListener('click', e => {
  const button = e.target.closest('.use-button'); if (!button) return;
  amount.value = button.dataset.value; fromUnit.value = button.dataset.from; toUnit.value = button.dataset.to; updateResult(true);
  $('.converter').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#clearHistory').addEventListener('click', () => { history = []; localStorage.removeItem('crossBorderHistory'); renderHistory(); });
$('#copyButton').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(result.textContent); $('#copyButton').textContent = '已复制'; setTimeout(() => $('#copyButton').textContent = '复制结果', 1200); }
  catch { $('#copyButton').textContent = '请手动复制'; }
});

buildDimensionInputs('#volumeDimensions', 'volume');
buildDimensionInputs('#weightDimensions', 'weight');
$('#actualWeightUnit').innerHTML = Object.entries(categories.weight.units).map(([key, unit]) => `<option value="${key}" ${key === 'kg' ? 'selected' : ''}>${unit.name} (${unit.symbol})</option>`).join('');
$('#shippingTools').addEventListener('input', e => {
  if (e.target.dataset.dimension === 'volume') calculateUsVolume();
  if (e.target.dataset.dimension === 'weight' || ['divisor','actualWeight','actualWeightUnit','freightPrice','freightPriceUnit'].includes(e.target.id)) calculateVolumetricWeight();
});

rateInput.value = localStorage.getItem('crossBorderRate') || '7.2000';
renderTabs(); renderUnits(true); renderQuick(); renderHistory(); updateResult(false);

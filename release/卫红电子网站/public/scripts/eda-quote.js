// EDA 设计报价估算,计价规则移植自桌面版「卫红EDA(PCB LAYOUT)设计报价系统」。
export const PINS_PER_DAY = 200;
export const DAILY_RATE = 1000;

const layerTiers = [
  { id: '4', label: '4 层及以下', rate: 5 },
  { id: '6', label: '6 层', rate: 5.5 },
  { id: '8', label: '8 层', rate: 6 },
  { id: '10', label: '10 层', rate: 6.25 },
  { id: '12', label: '12 层及以上', rate: 6.5 },
];

const viaTiers = [
  { id: '0', label: '通孔(0 阶)', factor: 1 },
  { id: '1', label: '一阶 HDI', factor: 1.05 },
  { id: '2', label: '二阶 HDI', factor: 1.1 },
  { id: '3', label: '三阶及以上 HDI', factor: 1.2 },
];

export function quoteLayout({ layerId, viaId, pins, days }) {
  const layer = layerTiers.find((tier) => tier.id === layerId) ?? layerTiers[0];
  const via = viaTiers.find((tier) => tier.id === viaId) ?? viaTiers[0];
  const standardDays = pins / PINS_PER_DAY;
  const byDay = days >= standardDays;
  const total = byDay ? DAILY_RATE * days : Math.floor(layer.rate * via.factor * pins);
  return { layer, via, standardDays, byDay, total };
}

export function edaQuotePanel() {
  const layerOptions = layerTiers.map((tier) =>
    `<option value="${tier.id}">${tier.label}</option>`).join('');
  const viaOptions = viaTiers.map((tier) =>
    `<option value="${tier.id}">${tier.label}</option>`).join('');
  return `<div class="quote-panel">
    <form class="quote-form" novalidate>
      <div class="quote-field">
        <label for="quote-layers">板子层数</label>
        <select id="quote-layers">${layerOptions}</select>
      </div>
      <div class="quote-field">
        <label for="quote-vias">HDI 阶数</label>
        <select id="quote-vias">${viaOptions}</select>
      </div>
      <div class="quote-field">
        <label for="quote-pins">pin 数</label>
        <input id="quote-pins" type="number" min="1" max="1000000" step="1" inputmode="numeric" placeholder="如 4000">
      </div>
      <div class="quote-field">
        <label for="quote-days">期望交付天数</label>
        <input id="quote-days" type="number" min="1" max="3650" step="1" inputmode="numeric" placeholder="如 30">
      </div>
      <div class="quote-actions">
        <button type="submit" class="button button-primary">开始估算</button>
        <button type="reset" class="button button-secondary">重新输入</button>
      </div>
    </form>
    <div class="quote-result" role="status" aria-live="polite">
      <p class="quote-result-label">估算价格(不含建库和摆件)</p>
      <p class="quote-result-amount"><output id="quote-total" for="quote-layers quote-vias quote-pins quote-days">—</output></p>
      <p class="quote-result-hint" id="quote-hint">请输入 pin 数与期望交付天数。</p>
      <p class="quote-result-note">估算结果仅供参考,最终报价以项目评估为准。</p>
    </div>
  </div>`;
}

export function bindEdaQuote(root) {
  const panel = root.querySelector('.quote-panel');
  if (!panel) return;
  const layers = panel.querySelector('#quote-layers');
  const vias = panel.querySelector('#quote-vias');
  const pins = panel.querySelector('#quote-pins');
  const days = panel.querySelector('#quote-days');
  const total = panel.querySelector('#quote-total');
  const hint = panel.querySelector('#quote-hint');

  const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 0 });

  function update() {
    const pinsValue = Number(pins.value);
    const daysValue = Number(days.value);
    if (!Number.isInteger(pinsValue) || pinsValue < 1 || !Number.isInteger(daysValue) || daysValue < 1) {
      total.textContent = '—';
      hint.hidden = false;
      return;
    }
    total.textContent = currency.format(quoteLayout({ layerId: layers.value, viaId: vias.value, pins: pinsValue, days: daysValue }).total);
    hint.hidden = true;
  }

  panel.querySelector('.quote-form').addEventListener('submit', (event) => {
    event.preventDefault();
    update();
  });
  panel.addEventListener('reset', () => setTimeout(update));
}

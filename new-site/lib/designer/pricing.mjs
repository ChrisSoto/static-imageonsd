export const pricingTiers = ['1–2', '3–5', '6–9', '10–15', '16–20', '21–25', '26–30', '31+'];
export const pricingStepCents = 200;

export const decorationRates = [
  { id: 'dtf-left', label: 'DTF · left chest', base: 1900 },
  { id: 'dtf-full', label: 'DTF · full print (10 in)', base: 2500 },
  { id: 'dtf-large', label: 'DTF · full print (over 10 in)', base: 2900 },
  { id: 'dtf-combo', label: 'DTF · front + 10 in back bundle', base: 3000 },
  { id: 'dtf-other', label: 'DTF · other placement', base: 700 },
  { id: 'dtg-left', label: 'DTG · left chest', base: 2900 },
  { id: 'dtg-full', label: 'DTG · full print (10 in)', base: 2900 },
  { id: 'dtg-large', label: 'DTG · full print (over 10 in)', base: 3500 },
  { id: 'dtg-combo', label: 'DTG · front + 10 in back bundle', base: 3500 },
  { id: 'embroidery-hat', label: 'Embroidery · hat', base: 2900 },
  { id: 'embroidery-chest', label: 'Embroidery · garment left chest', base: 2500 },
  { id: 'embroidery-second', label: 'Embroidery · second placement', base: 1250 },
];

export function pricingTierIndex(quantity) {
  if (quantity <= 2) return 0;
  if (quantity <= 5) return 1;
  if (quantity <= 9) return 2;
  if (quantity <= 15) return 3;
  if (quantity <= 20) return 4;
  if (quantity <= 25) return 5;
  if (quantity <= 30) return 6;
  return 7;
}

export function decorationEstimate({ product, method, placement, widthInches, quantity }) {
  if (!product || !Number.isInteger(quantity) || quantity < 1) return null;
  const methodKey = String(method || '').toLowerCase();
  const place = String(placement || '').trim().toLowerCase();
  const isHat = /cap|hat|headwear/i.test(product.category || '');
  let service;

  if (methodKey === 'embroidery') {
    service = isHat ? 'embroidery-hat' : 'embroidery-chest';
  } else if (methodKey === 'dtf' || methodKey === 'dtg') {
    if (/left chest|^chest$/.test(place)) service = `${methodKey}-left`;
    else if (/center|front|back|full|custom/.test(place)) {
      service = `${methodKey}-${widthInches > 10 ? 'large' : 'full'}`;
    } else if (methodKey === 'dtf') service = 'dtf-other';
  }

  const rate = decorationRates.find(row => row.id === service);
  if (!rate) return null;
  const unitCents = Math.max(0, rate.base - pricingStepCents * pricingTierIndex(quantity));
  return { service: rate.id, label: rate.label, unitCents, totalCents: unitCents * quantity };
}

// Estimate one charge for each decorated garment side. When artwork is on
// both front and back, use the listed front + 10 in back bundle when eligible.
export function mockupDecorationEstimate({ product, layers, method, placement, widthInches, quantity, activeView }) {
  if (!product || !Number.isInteger(quantity) || quantity < 1) return null;
  const bySide = new Map();
  for (const layer of layers || []) {
    if (!bySide.has(layer.view)) bySide.set(layer.view, layer);
  }
  if (!bySide.size) {
    bySide.set(activeView || 'front', { method, position: placement, widthInches });
  }

  const tier = pricingTierIndex(quantity);
  const chargeFor = layer => decorationEstimate({
    product,
    method: layer.method || method,
    placement: layer.position || placement,
    widthInches: layer.widthInches ?? (layer.width == null ? widthInches : layer.width / 48 * 16),
    quantity: 1,
  })?.unitCents ?? null;

  const front = bySide.get('front');
  const back = bySide.get('back');
  let unitCents = 0;
  let service = 'multiple-placements';
  if (front && back && (front.method || method) === (back.method || method)) {
    const sideMethod = String(front.method || method || '').toLowerCase();
    const backWidth = back.widthInches ?? ((back.width ?? positionsWidth(back.position || placement)) / 48 * 16);
    const bundle = backWidth <= 10 && decorationRates.find(rate => rate.id === `${sideMethod}-combo`);
    if (sideMethod === 'embroidery') {
      const firstRate = decorationRates.find(rate => rate.id === (/cap|hat|headwear/i.test(product.category || '') ? 'embroidery-hat' : 'embroidery-chest'));
      const secondRate = decorationRates.find(rate => rate.id === 'embroidery-second');
      unitCents = Math.max(0, firstRate.base - pricingStepCents * tier) + Math.max(0, secondRate.base - pricingStepCents * tier);
      service = `${firstRate.id}+${secondRate.id}`;
    } else if (bundle) {
      unitCents = Math.max(0, bundle.base - pricingStepCents * tier);
      service = bundle.id;
    } else {
      const frontCost = chargeFor(front), backCost = chargeFor(back);
      if (frontCost === null || backCost === null) return null;
      unitCents = Math.max(0, frontCost - pricingStepCents * tier) + Math.max(0, backCost - pricingStepCents * tier);
    }
  } else {
    for (const layer of bySide.values()) {
      const amount = chargeFor(layer);
      if (amount === null) return null;
      unitCents += Math.max(0, amount - pricingStepCents * tier);
    }
    if (bySide.size === 1) {
      const layer = bySide.values().next().value;
      service = decorationEstimate({ product, method: layer.method || method, placement: layer.position || placement,
        widthInches: layer.widthInches ?? (layer.width == null ? widthInches : layer.width / 48 * 16), quantity: 1 })?.service || service;
    }
  }
  return { service, unitCents, totalCents: unitCents * quantity, sides: [...bySide.keys()] };
}

function positionsWidth(placement, fallback) {
  if (/full|center|front|back/i.test(String(placement || ''))) return 34;
  if (/chest/i.test(String(placement || ''))) return 19;
  return fallback;
}

export const formatMoney = cents => `$${(Math.max(0, cents) / 100).toFixed(2)}`;

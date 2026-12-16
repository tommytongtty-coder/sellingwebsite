// Shared fee calculation. Extracted from offers.service so that
// orders.service can use it without a circular import
// (offers.service -> orders.service -> fees.service).
// Platform fee 2%; credit-card fee 5% (manual FPS / bank transfer
// payments pass no payment method, so no card fee); install HK$200.

export function calculateFees({ amount, payment, installation }) {
  const price = Number(amount) || 0;
  const platformFee = Math.round(price * 0.02 * 100) / 100;
  const paymentFee = payment === 'credit_card' ? Math.round(price * 0.05 * 100) / 100 : 0;
  const installFee = installation ? 200 : 0;
  const shippingFee = 0;
  const total = price + platformFee + paymentFee + installFee + shippingFee;
  return { platformFee, paymentFee, installFee, shippingFee, total };
}

const { v4: uuidv4 } = require('uuid');

function randomTail() {
  return Math.floor(Math.random() * 900000 + 100000).toString();
}

function simulateInstantPayout({ amount, upiId, mode = 'UPI_SIMULATOR' }) {
  const initiatedAt = new Date();
  const processingMs = 2000 + Math.floor(Math.random() * 4500);
  const successRate = mode === 'RAZORPAY_TEST' ? 0.96 : 0.98;
  const succeeded = Math.random() < successRate;

  const payoutId = `pout_${uuidv4().slice(0, 8)}`;
  const gatewayRef = mode === 'RAZORPAY_TEST'
    ? `rzp_test_${randomTail()}`
    : `upi_${randomTail()}`;

  return {
    id: payoutId,
    gateway: mode,
    amount,
    currency: 'INR',
    beneficiary: upiId,
    status: succeeded ? 'processed' : 'failed',
    initiatedAt: initiatedAt.toISOString(),
    completedAt: new Date(initiatedAt.getTime() + processingMs).toISOString(),
    estimatedSettlementSeconds: Math.round(processingMs / 1000),
    gatewayReference: gatewayRef,
    narration: 'GigRakshak parametric income protection payout',
    failureReason: succeeded ? null : 'Beneficiary VPA unreachable in sandbox',
  };
}

module.exports = {
  simulateInstantPayout,
};

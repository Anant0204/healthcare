// The client's Risk Assessment Matrix. Rows are likelihood 1-5, columns are effect 1-5.
// Must match backend/src/utils/riskMatrix.js, which has the final say when saving.
// The level cannot be worked out from the score alone: 2x2 is Low but 4x1 is Low / Medium.
const L = 'LOW';
const LM = 'LOW_MEDIUM';
const MH = 'MEDIUM_HIGH';
const H = 'HIGH';

export const RISK_MATRIX = {
  1: [L, L, L, LM, MH],
  2: [L, L, LM, LM, MH],
  3: [LM, LM, MH, MH, H],
  4: [LM, MH, MH, H, H],
  5: [MH, MH, H, H, H],
};

// MEDIUM and CRITICAL only appear on assessments made before the matrix was added.
const LABELS = {
  LOW: 'Low',
  LOW_MEDIUM: 'Low / Medium',
  MEDIUM: 'Medium',
  MEDIUM_HIGH: 'Medium / High',
  HIGH: 'High',
  CRITICAL: 'Critical',
};

export function getRiskResult(likelihood, effect) {
  const l = Number(likelihood);
  const e = Number(effect);
  const level = RISK_MATRIX[l]?.[e - 1];
  return level ? { score: l * e, level } : null;
}

export function riskLevelLabel(level) {
  return LABELS[level] || level || '--';
}

export function getRiskLevelVariant(level) {
  if (level === 'CRITICAL' || level === 'HIGH') return 'danger';
  if (level === 'LOW') return 'teal';
  return 'warning';
}

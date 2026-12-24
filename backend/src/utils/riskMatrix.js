// The client's Risk Assessment Matrix. Rows are likelihood 1-5, columns are effect (severityScore) 1-5.
// Must match frontend/src/utils/riskMatrix.js.
const L = 'LOW';
const LM = 'LOW_MEDIUM';
const MH = 'MEDIUM_HIGH';
const H = 'HIGH';

const RISK_MATRIX = {
  1: [L, L, L, LM, MH],
  2: [L, L, LM, LM, MH],
  3: [LM, LM, MH, MH, H],
  4: [LM, MH, MH, H, H],
  5: [MH, MH, H, H, H],
};

/** Sets riskScore and riskLevel from the two scores; leaves unscored assessments as they are. */
export function applyRiskMatrix(data) {
  const level = RISK_MATRIX[data.likelihoodScore]?.[data.severityScore - 1];
  if (!level) return data;
  return { ...data, riskScore: data.likelihoodScore * data.severityScore, riskLevel: level };
}

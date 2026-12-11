import { getSystemHealth } from '../services/healthService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const checkHealth = asyncHandler(async (_req, res) => {
  const health = await getSystemHealth();
  res.status(200).json({
    success: true,
    data: health,
  });
});


import { asyncHandler } from '../utils/asyncHandler.js';
import { getStatistics } from '../services/statisticsService.js';

export const get = asyncHandler(async (req, res) => {
  const data = await getStatistics(req.query);
  res.status(200).json({ success: true, data });
});

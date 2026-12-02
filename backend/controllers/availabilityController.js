import { asyncHandler } from '../utils/asyncHandler.js';
import { getAvailability } from '../services/parkingService.js';

export const getForParking = asyncHandler(async (req, res) => {
  const data = await getAvailability(req.params.id, req.query);
  res.status(200).json({ success: true, data });
});

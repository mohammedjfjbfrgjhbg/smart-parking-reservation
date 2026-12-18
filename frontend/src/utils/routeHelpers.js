import { haversineMeters } from '../hooks/useGeolocation.js';

/**
 * Given a polyline array of { lat, lng } points and the car's current { lat, lng },
 * trims all passed vertices behind the car and returns:
 * - remainingPath: [{ lat, lng }, ...] starting at carPos
 * - remainingMeters: total distance along remainingPath
 */
export function trimRouteFromPosition(path, carPos) {
  if (!Array.isArray(path) || path.length === 0 || !carPos) {
    return { remainingPath: [], remainingMeters: 0 };
  }

  let closestIdx = 0;
  let minDist = Infinity;

  for (let i = 0; i < path.length; i += 1) {
    const d = haversineMeters(carPos, path[i]) ?? Infinity;
    if (d < minDist) {
      minDist = d;
      closestIdx = i;
    }
  }

  // Advance one vertex forward so the line doesn't pull backward toward the vertex just passed
  const startIdx = Math.min(closestIdx + 1, path.length - 1);
  const remainingPath = [carPos, ...path.slice(startIdx)];

  let remainingMeters = 0;
  for (let i = 0; i < remainingPath.length - 1; i += 1) {
    remainingMeters += haversineMeters(remainingPath[i], remainingPath[i + 1]) || 0;
  }

  return { remainingPath, remainingMeters };
}

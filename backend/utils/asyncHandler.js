/**
 * Enveloppe un handler async pour transmettre les erreurs au middleware
 * centralisé. Express 4 ne capture pas automatiquement les rejets de promesse.
 */
export function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

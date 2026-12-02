import { AppError } from '../utils/AppError.js';

/**
 * Valide une partie de la requête avec Zod. Les champs inconnus sont retirés
 * (strip par défaut) : un utilisateur ne peut donc pas s'auto-attribuer `role`.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError('Données invalides.', 400, 'VALIDATION_ERROR', details));
    }
    req[source] = result.data;
    return next();
  };
}

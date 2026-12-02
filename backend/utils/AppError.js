export class AppError extends Error {
  constructor(message, statusCode = 500, code = undefined, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export function conflict(message = 'Ce créneau est déjà réservé pour cette place.') {
  return new AppError(message, 409, 'SLOT_ALREADY_BOOKED');
}

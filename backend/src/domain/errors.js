/*
 * One error class per HTTP outcome. Services throw these (fail fast);
 * only the API layer's errorHandler turns them into status codes, so services never know about HTTP.
 */
class AppError extends Error {
  constructor(message, status) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
}

class ValidationError extends AppError {
  constructor(message) { super(message, 400); }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') { super(message, 401); }
}

class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to do this') { super(message, 403); }
}

class NotFoundError extends AppError {
  constructor(message = 'Not found') { super(message, 404); }
}

module.exports = { AppError, ValidationError, UnauthorizedError, ForbiddenError, NotFoundError };

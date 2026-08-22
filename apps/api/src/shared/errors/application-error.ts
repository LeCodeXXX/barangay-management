export class ApplicationError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApplicationError";
  }
}

export class ValidationError extends ApplicationError {
  constructor(details: unknown) {
    super("The request contains invalid data.", 400, "VALIDATION_ERROR", details);
  }
}

export class AuthenticationError extends ApplicationError {
  constructor(message = "Authentication is required.") {
    super(message, 401, "AUTHENTICATION_REQUIRED");
  }
}

export class AuthorizationError extends ApplicationError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403, "PERMISSION_DENIED");
  }
}

export class MfaRequiredError extends ApplicationError {
  constructor() {
    super("Fresh multi-factor authentication is required for this action.", 403, "MFA_REQUIRED");
  }
}

export class PasswordChangeRequiredError extends ApplicationError {
  constructor() {
    super("Change the temporary password before performing privileged actions.", 403, "PASSWORD_CHANGE_REQUIRED");
  }
}

export class NotFoundError extends ApplicationError {
  constructor(resource: string) {
    super(`${resource} was not found.`, 404, "NOT_FOUND");
  }
}

export class ConflictError extends ApplicationError {
  constructor(message: string, code = "CONFLICT") {
    super(message, 409, code);
  }
}

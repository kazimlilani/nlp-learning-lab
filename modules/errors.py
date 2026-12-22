"""Shared exception types for the NLP Learning Lab API."""


class APIError(Exception):
    """An error that can be safely shown to the student as structured JSON."""

    def __init__(self, message, status_code=400, code="BAD_REQUEST", details=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details or {}


class ValidationError(APIError):
    def __init__(self, message, details=None):
        super().__init__(message, status_code=400, code="VALIDATION_ERROR", details=details)


class NotFoundError(APIError):
    def __init__(self, message, details=None, code="NOT_FOUND"):
        super().__init__(message, status_code=404, code=code, details=details)


class ModelUnavailableError(APIError):
    def __init__(self, message, details=None, code="MODEL_UNAVAILABLE"):
        super().__init__(message, status_code=503, code=code, details=details)

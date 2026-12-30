"""Errors that are safe to show to the person using the app."""


class UserError(Exception):
    """A problem with the request, with a stable code the frontend can translate."""

    def __init__(self, code: str, message: str, status: int = 422):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status

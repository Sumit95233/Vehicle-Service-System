import logging
import time
from typing import Callable

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_identity_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models.user import User, UserRole

logger = logging.getLogger("autopulse.api")
bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    identity_db: Session = Depends(get_identity_db),
) -> User:
    """Extract and validate the authenticated user from identity.db."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Authentication required. Please sign in.")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError) as exc:
        raise UnauthorizedError("Invalid or expired authentication token.") from exc

    user = identity_db.get(User, user_id)
    if not user or not user.is_active:
        raise UnauthorizedError("User account is inactive or no longer exists.")
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    allowed = {role.value for role in allowed_roles}

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.value not in allowed:
            raise ForbiddenError("You do not have permission to perform this action.")
        return current_user

    return _checker


async def request_timing_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{duration_ms:.2f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    logger.info("%s %s -> %s (%.1fms)", request.method, request.url.path, response.status_code, duration_ms)
    return response

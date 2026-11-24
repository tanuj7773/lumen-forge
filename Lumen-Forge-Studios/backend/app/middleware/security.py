"""
Security middleware: HTTP security headers + sliding window rate limiting.
"""
import time
import logging
from collections import defaultdict
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

logger = logging.getLogger(__name__)

# In-memory rate limit store: {key: [timestamps]}
_rate_store: dict[str, list[float]] = defaultdict(list)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.url.scheme == "https":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Sliding-window rate limiter for sensitive authentication and public endpoints."""
    
    AUTH_PATHS = {
        "/api/auth/login",
        "/api/auth/register",
        "/api/auth/forgot-password",
        "/api/auth/reset-password",
        "/auth/login",
        "/auth/register",
    }
    AUTH_LIMIT = 20    # max 20 attempts per minute
    API_LIMIT = 300    # max 300 requests per minute
    WINDOW = 60        # 60 second window
    
    async def dispatch(self, request: Request, call_next):
        forwarded_for = request.headers.get("X-Forwarded-For")
        client_ip = (
            forwarded_for.split(",")[0].strip()
            if forwarded_for
            else (request.client.host if request.client else "unknown")
        )
        
        path = request.url.path
        is_auth = path in self.AUTH_PATHS
        limit = self.AUTH_LIMIT if is_auth else self.API_LIMIT
        
        # Rate limit only API endpoints
        if not (is_auth or path.startswith("/api/")):
            return await call_next(request)
        
        key = f"{client_ip}:{'auth' if is_auth else 'api'}"
        now = time.time()
        
        # Clean older entries
        _rate_store[key] = [t for t in _rate_store[key] if now - t < self.WINDOW]
        
        if len(_rate_store[key]) >= limit:
            logger.warning(f"Rate limit exceeded for {client_ip} on {path}")
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please wait and try again shortly."},
                headers={"Retry-After": "60"},
            )
        
        _rate_store[key].append(now)
        return await call_next(request)

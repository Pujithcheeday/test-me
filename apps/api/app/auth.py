from __future__ import annotations

from dataclasses import dataclass

import jwt
from fastapi import Header, HTTPException

from app.config import Settings, get_settings


@dataclass
class VerifiedUser:
    user_id: str
    email: str | None = None


def verify_supabase_bearer_token(
    authorization: str | None,
    settings: Settings,
) -> VerifiedUser:
    """
    Verify a Supabase user JWT against SUPABASE_JWKS_URL (no admin key needed).
    Never trusts a client-supplied user_id.
    """
    if not settings.enable_history:
        raise HTTPException(
            status_code=403,
            detail="Cloud history is disabled (ENABLE_HISTORY=false).",
        )

    jwks_url = settings.supabase_jwks_url.strip()
    if not jwks_url and settings.supabase_url.strip():
        jwks_url = settings.supabase_url.rstrip("/") + "/auth/v1/.well-known/jwks.json"
    if not jwks_url:
        raise HTTPException(
            status_code=503,
            detail="SUPABASE_JWKS_URL or SUPABASE_URL is not configured.",
        )

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token.")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Empty Bearer token.")

    try:
        jwk_client = jwt.PyJWKClient(jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256"],
            audience="authenticated",
        )
        sub = str(payload.get("sub", "")).strip()
        if not sub:
            raise HTTPException(status_code=401, detail="Token missing subject.")
        return VerifiedUser(user_id=sub, email=payload.get("email"))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=401, detail=f"Invalid or expired token ({exc})."
        ) from exc


def get_current_user(
    authorization: str | None = Header(default=None),
) -> VerifiedUser:
    return verify_supabase_bearer_token(authorization, get_settings())

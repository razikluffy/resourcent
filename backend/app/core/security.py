from dataclasses import dataclass
from typing import Optional
import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)

DEMO_SHOP_ID = "22222222-2222-2222-2222-222222222201"


@dataclass
class CurrentUser:
    user_id: str
    shop_id: str
    role: str  # "owner" | "staff"
    full_name: str


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    x_demo_role: Optional[str] = Header(default=None, alias="X-Demo-Role"),
) -> CurrentUser:
    """
    Verifies Supabase JWT Bearer token (signature, issuer, audience, expiry) when configured.
    Falls back to isolated local demo user when SUPABASE_URL is not configured.
    """
    if settings.SUPABASE_URL and credentials:
        token = credentials.credentials
        try:
            jwks_url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
            jwks_client = jwt.PyJWKClient(jwks_url)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256", "ES256"],
                audience="authenticated",
                issuer=f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1",
            )
            user_meta = payload.get("user_metadata", {})
            return CurrentUser(
                user_id=payload["sub"],
                shop_id=user_meta.get("shop_id", DEMO_SHOP_ID),
                role=user_meta.get("role", "staff"),
                full_name=user_meta.get("full_name", payload.get("email", "Shop User")),
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Invalid or expired authentication token: {exc}",
            ) from exc

    if settings.SUPABASE_URL and not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token",
        )

    # Local Demo Mode (no external Supabase credentials configured)
    role = x_demo_role if x_demo_role in ("owner", "staff") else "owner"
    return CurrentUser(
        user_id="user-owner-1" if role == "owner" else "user-staff-1",
        shop_id=DEMO_SHOP_ID,
        role=role,
        full_name="Senthil Nathan (Owner)" if role == "owner" else "Karthik Raja (Staff)",
    )


def require_owner(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    if user.role != "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner permissions required for this operation",
        )
    return user

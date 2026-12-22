import logging
import uuid
from functools import lru_cache

import jwt
from jwt import PyJWKClient
from jwt.exceptions import PyJWKClientConnectionError, PyJWKClientError
from django.conf import settings
from rest_framework.authentication import (
    BaseAuthentication,
    get_authorization_header,
)
from rest_framework.exceptions import APIException, AuthenticationFailed

from .models import User

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_jwks_client(url):
    return PyJWKClient(url)


class SupabaseIdentity:
    is_authenticated = True
    is_anonymous = False
    role = "unregistered"
    id = None

    def __init__(self, uid, email):
        self.supabase_uid = uid
        self.email = email or ""


class SupabaseJWTAuthentication(BaseAuthentication):
    def authenticate_header(self, request):
        return "Bearer"

    def authenticate(self, request):
        header = get_authorization_header(request).split()
        if not header:
            return None

        if len(header) != 2 or header[0].lower() != b"bearer":
            raise AuthenticationFailed(
                "Authorization header must be Bearer <token>."
            )

        try:
            token = header[1].decode("ascii")
        except UnicodeDecodeError:
            raise AuthenticationFailed("Invalid Supabase access token.")

        issuer = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1"
        if not settings.SUPABASE_JWKS_URL or not settings.SUPABASE_URL:
            logger.error("Supabase JWT verification is not configured.")
            raise APIException("Authentication verification is unavailable.")

        try:
            signing_key = get_jwks_client(
                settings.SUPABASE_JWKS_URL
            ).get_signing_key_from_jwt(token).key
            claims = jwt.decode(
                token,
                signing_key,
                algorithms=["ES256", "RS256"],
                audience="authenticated",
                issuer=issuer,
                options={
                    "require": ["exp", "sub", "aud", "iss"],
                },
            )
        except PyJWKClientConnectionError:
            logger.error("Could not retrieve Supabase signing keys.")
            raise APIException("Authentication verification is unavailable.")
        except PyJWKClientError:
            logger.warning("Supabase token did not match a configured signing key.")
            raise AuthenticationFailed("Invalid Supabase access token.")
        except jwt.InvalidTokenError:
            logger.warning("Supabase access token failed validation.")
            raise AuthenticationFailed("Invalid Supabase access token.")

        try:
            uid = uuid.UUID(claims["sub"])
        except (KeyError, TypeError, ValueError, AttributeError):
            raise AuthenticationFailed("Token does not contain a valid user ID.")

        user = User.objects.filter(supabase_uid=uid).first()
        if user is None:
            user = SupabaseIdentity(str(uid), claims.get("email"))

        return (user, token)
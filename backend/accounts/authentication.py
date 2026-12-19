import jwt
from jwt import PyJWKClient
from django.conf import settings
from rest_framework.authentication import (
    BaseAuthentication,
    get_authorization_header,
)
from rest_framework.exceptions import AuthenticationFailed

from .models import User


class SupabaseIdentity:
    is_authenticated = True
    is_anonymous = False
    role = "unregistered"
    id = None

    def __init__(self, uid, email):
        self.supabase_uid = uid
        self.email = email or ""


class SupabaseJWTAuthentication(BaseAuthentication):

    def authenticate(self, request):
        header = get_authorization_header(request).split()

        if not header:
            return None

        if len(header) != 2 or header[0].lower() != b"bearer":
            raise AuthenticationFailed(
                "Authorization header must be Bearer <token>."
            )

        token = header[1].decode("utf-8")

        if not settings.SUPABASE_JWKS_URL:
            raise AuthenticationFailed(
                "Server authentication is not configured."
            )

        try:
            signing_key = PyJWKClient(
                settings.SUPABASE_JWKS_URL
            ).get_signing_key_from_jwt(token).key

            claims = jwt.decode(
                token,
                signing_key,
                algorithms=["ES256", "RS256"],
                audience="authenticated",
                options={
                    "require": ["exp", "sub", "aud"]
                },
            )

            uid = claims.get("sub")

            if not uid:
                raise AuthenticationFailed(
                    "Token does not contain a user ID."
                )

            user = User.objects.filter(
                supabase_uid=uid
            ).first()

            if user is None:
                user = SupabaseIdentity(
                    uid,
                    claims.get("email"),
                )

        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed(
                "Supabase access token has expired. Please sign in again."
            )

        except jwt.InvalidAudienceError:
            raise AuthenticationFailed(
                "Invalid token audience."
            )

        except jwt.InvalidTokenError as exc:
            print(
                "JWT verification error:",
                type(exc).__name__,
                str(exc),
            )
            raise AuthenticationFailed(
                "Invalid Supabase access token."
            )

        except Exception as exc:
            print(
                "JWT verification error:",
                type(exc).__name__,
                str(exc),
            )
            raise AuthenticationFailed(
                "Could not verify Supabase access token."
            )

        return (user, token)
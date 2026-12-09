"""Authentication helpers.

LenientTokenAuthentication behaves exactly like DRF's TokenAuthentication,
except that an *invalid* token (revoked, expired, or garbage) is treated as
"no credentials" instead of raising AuthenticationFailed.

Why: DRF runs authentication before permissions, so a stale token stored in
the client would make even AllowAny endpoints (login, register, password
reset) fail with 401 "Invalid token." — locking the user out permanently
after e.g. a password reset revoked every token. With this class, protected
endpoints still reject the request (as an anonymous user), while public
endpoints simply proceed.
"""
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed


class LenientTokenAuthentication(TokenAuthentication):
    def authenticate_credentials(self, key):
        try:
            return super().authenticate_credentials(key)
        except AuthenticationFailed:
            return None

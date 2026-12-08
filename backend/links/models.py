"""Models for the ShortLink backend."""

import hashlib
import re
import secrets
import string

from django.conf import settings
from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone

SHORT_CODE_RE = re.compile(r"^[a-z0-9-]+$")
_ALPHABET = string.ascii_lowercase + string.digits


def generate_short_code(length: int = 6) -> str:
    """Random lowercase alphanumeric short code, e.g. ``kx7d2q``."""
    return "".join(secrets.choice(_ALPHABET) for _ in range(length))


def hash_ip(ip: str) -> str:
    """One-way hash of a client IP; the raw IP is never stored."""
    return hashlib.sha256(ip.encode("utf-8")).hexdigest()


class Link(models.Model):
    """A shortened link owned by one user."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        EXPIRED = "expired", "Expired"
        DISABLED = "disabled", "Disabled"

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="links")
    title = models.CharField(max_length=200, blank=True)
    short_code = models.SlugField(max_length=64, unique=True)
    destination = models.URLField(max_length=2048)
    clicks = models.PositiveIntegerField(default=0)  # denormalised, kept in sync
    unique_visitors = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(null=True, blank=True)
    tags = models.CharField(max_length=500, blank=True,
                            help_text="Comma-separated tags, e.g. 'resume, jobs'")
    status = models.CharField(max_length=10, choices=Status.choices,
                              default=Status.ACTIVE)
    utm_source = models.CharField(max_length=100, blank=True)
    utm_medium = models.CharField(max_length=100, blank=True)
    utm_campaign = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["owner", "-created_at"])]

    def __str__(self) -> str:
        return f"{settings.SHORT_DOMAIN}/{self.short_code}"

    @property
    def short_url(self) -> str:
        return f"https://{settings.SHORT_DOMAIN}/{self.short_code}"

    def is_expired(self) -> bool:
        if self.status == self.Status.EXPIRED:
            return True
        return bool(self.expires_at and self.expires_at <= timezone.now())

    def effective_status(self) -> str:
        """Status as the outside world should see it (expiry wins)."""
        if self.status == self.Status.DISABLED:
            return self.Status.DISABLED
        if self.is_expired():
            return self.Status.EXPIRED
        return self.Status.ACTIVE

    def tag_list(self) -> list[str]:
        return [t.strip() for t in self.tags.split(",") if t.strip()]


class Click(models.Model):
    """One recorded click on a link. The raw IP is never stored."""

    DEVICE_CHOICES = [
        ("mobile", "Mobile"),
        ("desktop", "Desktop"),
        ("tablet", "Tablet"),
    ]

    link = models.ForeignKey(Link, on_delete=models.CASCADE, related_name="click_rows")
    clicked_at = models.DateTimeField(default=timezone.now)
    city = models.CharField(max_length=100, default="Unknown")
    device = models.CharField(max_length=10, choices=DEVICE_CHOICES, default="desktop")
    browser = models.CharField(max_length=50, default="Other")
    referrer = models.CharField(max_length=200, default="Direct")
    ip_hash = models.CharField(max_length=64, db_index=True)
    user_agent = models.CharField(max_length=512, blank=True)

    class Meta:
        ordering = ["-clicked_at"]
        indexes = [models.Index(fields=["link", "-clicked_at"])]


class OtpCode(models.Model):
    """A phone OTP. Only the hash of the code is stored, never the code."""

    phone = models.CharField(max_length=20, db_index=True)
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    attempts = models.PositiveIntegerField(default=0)
    used = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def hash_code(cls, code: str) -> str:
        return hashlib.sha256(code.encode("utf-8")).hexdigest()

    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at

    def is_locked(self) -> bool:
        return self.attempts >= settings.OTP_MAX_ATTEMPTS

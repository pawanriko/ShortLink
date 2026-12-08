"""DRF serializers for the ShortLink API."""

from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Link, SHORT_CODE_RE


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    name = serializers.CharField(max_length=150)

    def validate_email(self, value: str) -> str:
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def create(self, validated_data: dict) -> User:
        return User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["name"],
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class PhoneRequestSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=20)

    def validate_phone(self, value: str) -> str:
        digits = "".join(c for c in value if c.isdigit())
        if len(digits) < 10 or len(digits) > 15:
            raise serializers.ValidationError("Enter a valid phone number.")
        return value.strip()


class PhoneVerifySerializer(PhoneRequestSerializer):
    code = serializers.CharField(min_length=6, max_length=6)
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)


class LinkSerializer(serializers.ModelSerializer):
    short_url = serializers.ReadOnlyField()
    status = serializers.SerializerMethodField()
    tags = serializers.ListField(
        child=serializers.CharField(), required=False, default=list
    )

    class Meta:
        model = Link
        fields = [
            "short_code", "title", "destination", "short_url", "clicks",
            "unique_visitors", "created_at", "expires_at", "tags", "status",
            "utm_source", "utm_medium", "utm_campaign",
        ]
        read_only_fields = ["short_code", "clicks", "unique_visitors", "created_at"]

    def get_status(self, obj: Link) -> str:
        return obj.effective_status()

    def to_representation(self, instance: Link) -> dict:
        data = super().to_representation(instance)
        data["tags"] = instance.tag_list()
        return data

    def validate_destination(self, value: str) -> str:
        if not value.startswith(("http://", "https://")):
            raise serializers.ValidationError(
                "That address does not look like a link. Check it starts with https:// and try again."
            )
        return value

    def _tags_to_string(self, tags) -> str:
        if isinstance(tags, str):
            return tags
        return ", ".join(t for t in (tags or []) if str(t).strip())

    def create(self, validated_data: dict) -> Link:
        tags = validated_data.pop("tags", [])
        validated_data["tags"] = self._tags_to_string(tags)
        return super().create(validated_data)

    def update(self, instance: Link, validated_data: dict) -> Link:
        if "tags" in validated_data:
            validated_data["tags"] = self._tags_to_string(validated_data.pop("tags"))
        return super().update(instance, validated_data)


class LinkCreateSerializer(LinkSerializer):
    """Create accepts an optional custom alias (``short_code``)."""

    short_code = serializers.CharField(max_length=64, required=False, allow_blank=True)

    class Meta(LinkSerializer.Meta):
        read_only_fields = ["clicks", "unique_visitors", "created_at"]

    def validate_short_code(self, value: str) -> str:
        value = (value or "").strip().lower()
        if not value:
            return value
        if not SHORT_CODE_RE.match(value):
            raise serializers.ValidationError(
                "Use only letters, numbers, and hyphens."
            )
        return value


class ClickRowSerializer(serializers.Serializer):
    clicked_at = serializers.DateTimeField()
    city = serializers.CharField()
    device = serializers.CharField()
    browser = serializers.CharField()
    referrer = serializers.CharField()

from django.contrib import admin

from .models import Click, Link, OtpCode


@admin.register(Link)
class LinkAdmin(admin.ModelAdmin):
    list_display = ("short_code", "title", "owner", "clicks", "status", "created_at")
    search_fields = ("short_code", "title", "destination")
    list_filter = ("status",)


@admin.register(Click)
class ClickAdmin(admin.ModelAdmin):
    list_display = ("link", "clicked_at", "city", "device", "browser", "referrer")
    list_filter = ("device", "browser", "city")


@admin.register(OtpCode)
class OtpCodeAdmin(admin.ModelAdmin):
    list_display = ("phone", "created_at", "expires_at", "attempts", "used")

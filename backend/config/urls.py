from django.contrib import admin
from django.urls import include, path

from links.views import redirect_link

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("links.urls")),
    # Both spellings redirect-and-count in one hop; without the second rule
    # Django's APPEND_SLASH sent a 301 first, which lost the original referrer.
    path("r/<str:code>/", redirect_link, name="redirect-link"),
    path("r/<str:code>", redirect_link, name="redirect-link-no-slash"),
]

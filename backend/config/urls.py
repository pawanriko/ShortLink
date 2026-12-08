from django.contrib import admin
from django.urls import include, path

from links.views import redirect_link

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("links.urls")),
    path("r/<str:code>/", redirect_link, name="redirect-link"),
]

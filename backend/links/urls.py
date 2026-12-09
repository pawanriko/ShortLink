from django.urls import path

from . import views

urlpatterns = [
    path("auth/register", views.register, name="auth-register"),
    path("auth/login", views.login, name="auth-login"),
    path("auth/logout", views.logout, name="auth-logout"),
    path("auth/account", views.delete_account, name="auth-delete-account"),
    path("auth/me", views.me, name="auth-me"),
    path("auth/profile", views.profile, name="auth-profile"),
    path("auth/password", views.change_password, name="auth-password"),
    path("auth/password/reset-request", views.password_reset_request,
         name="auth-password-reset-request"),
    path("auth/password/reset-confirm", views.password_reset_confirm,
         name="auth-password-reset-confirm"),
    path("auth/phone/request-otp", views.request_otp, name="auth-request-otp"),
    path("auth/phone/verify-otp", views.verify_otp, name="auth-verify-otp"),
    path("links/", views.LinkListCreateView.as_view(), name="link-list-create"),
    path("links/check-alias/", views.check_alias, name="link-check-alias"),
    path("links/<str:code>/analytics/", views.link_analytics_app,
         name="link-analytics-app"),
    path("links/<str:code>/qr/", views.link_qr, name="link-qr"),
    path("links/<str:code>/export.csv", views.link_export_csv, name="link-export-csv"),
    path("links/<str:code>/", views.LinkDetailView.as_view(), name="link-detail"),
    path("analytics/", views.account_analytics, name="account-analytics"),
    path("analytics/account/", views.account_stats_app, name="account-stats-app"),
    path("analytics/account-series/", views.account_series_app,
         name="account-series-app"),
    path("analytics/weekly/", views.weekly_app, name="weekly-app"),
    path("analytics/<str:code>/", views.link_analytics, name="link-analytics"),
]

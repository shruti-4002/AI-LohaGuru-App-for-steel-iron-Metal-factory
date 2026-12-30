"""
URL routing for the foundry app (mounted at /api/).
"""

from django.urls import path

from .views import (
    CopilotChatView,
    DashboardStatsView,
    DemoAuthView,
    GradesListView,
    HealthCheckView,
    HeatAIOptimizeView,
    HeatDetailView,
    HeatListCreateView,
    HeatSampleExcelView,
    HeatUploadExcelView,
    LoginView,
    MeView,
    RegisterView,
    SummaryPdfView,
    SummaryPreviewView,
    WhatsAppLogsView,
    WhatsAppSendSummaryView,
    WhatsAppSettingsView,
)

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health"),
    path("grades/", GradesListView.as_view(), name="grades-list"),
    # Auth
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/demo/", DemoAuthView.as_view(), name="auth-demo"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    # Dashboard
    path("dashboard/stats/", DashboardStatsView.as_view(), name="dashboard-stats"),
    # Heats
    path("heats/", HeatListCreateView.as_view(), name="heats-list-create"),
    path("heats/upload-excel/", HeatUploadExcelView.as_view(), name="heats-upload-excel"),
    path("heats/sample-excel/", HeatSampleExcelView.as_view(), name="heats-sample-excel"),
    path("heats/<int:pk>/", HeatDetailView.as_view(), name="heats-detail"),
    path("heats/<int:pk>/ai-optimize/", HeatAIOptimizeView.as_view(), name="heats-ai-optimize"),
    # Summary & PDF
    path("summary/preview/", SummaryPreviewView.as_view(), name="summary-preview"),
    path("summary/pdf/", SummaryPdfView.as_view(), name="summary-pdf"),
    # WhatsApp
    path("whatsapp/settings/", WhatsAppSettingsView.as_view(), name="whatsapp-settings"),
    path("whatsapp/send-summary/", WhatsAppSendSummaryView.as_view(), name="whatsapp-send-summary"),
    path("whatsapp/logs/", WhatsAppLogsView.as_view(), name="whatsapp-logs"),
    # Copilot
    path("copilot/chat/", CopilotChatView.as_view(), name="copilot-chat"),
]

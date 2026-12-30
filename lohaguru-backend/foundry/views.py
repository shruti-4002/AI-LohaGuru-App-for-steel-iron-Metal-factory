"""
DRF API Views for LohaGuru.
All factory-scoped endpoints strictly filter by `request.user.factory`.
"""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from twilio.base.exceptions import TwilioRestException
from twilio.rest import Client as TwilioClient

from .ai import chat_with_copilot, optimize_heat_with_ai, ping_gemini
from .constants import GRADE_SPECS, VALID_GRADES
from .excel import generate_sample_excel_bytes, process_heat_upload
from .models import HeatBatch, SummaryAlertLog
from .pdf import generate_summary_pdf
from .seed_utils import ensure_demo_seeded
from .serializers import (
    HeatBatchSerializer,
    LoginSerializer,
    RegisterSerializer,
    SummaryAlertLogSerializer,
    UserProfileSerializer,
    WhatsAppSettingsSerializer,
)
from .services import build_summary_data, get_whatsapp_sandbox_meta

logger = logging.getLogger(__name__)


def _auth_payload(user) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserProfileSerializer(user).data,
    }


def _require_factory(user):
    if not getattr(user, "factory_id", None):
        return None
    return user.factory


class HealthCheckView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        engine = settings.DATABASES["default"]["ENGINE"]
        db_kind = "postgresql" if "postgresql" in engine else "sqlite"
        wa_meta = get_whatsapp_sandbox_meta()
        payload = {
            "status": "ok",
            "database": db_kind,
            "whatsapp_mode": wa_meta["whatsapp_mode"],
            "gemini_configured": bool(settings.GEMINI_API_KEY),
        }
        if request.query_params.get("ping_gemini") == "1":
            g_status, g_detail = ping_gemini()
            payload["gemini"] = g_status
            payload["gemini_detail"] = g_detail
        return Response(payload)


class GradesListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"grades": GRADE_SPECS})


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(_auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response(_auth_payload(user))


class DemoAuthView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        _, user, _ = ensure_demo_seeded()
        return Response(_auth_payload(user))


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        factory = _require_factory(request.user)
        if not factory:
            return Response(
                {"detail": "No factory linked to this account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now_local = timezone.localtime(timezone.now())
        today_date = now_local.date()

        heats = list(
            factory.heats.select_related("reading").order_by("-created_at", "-id")
        )
        total_heats = len(heats)
        active_heats_today = sum(
            1 for h in heats if timezone.localtime(h.created_at).date() == today_date
        )
        pass_count = sum(1 for h in heats if h.status == HeatBatch.STATUS_PASS)
        needs_addition_count = total_heats - pass_count
        pass_rate_pct = round((pass_count / total_heats) * 100, 1) if total_heats else 0.0

        total_energy = sum(float(h.energy_kwh or 0.0) for h in heats)
        total_tonnage = sum(float(h.tonnage or 0.0) for h in heats)
        avg_energy_kwh_per_ton = (
            round(total_energy / total_tonnage, 1) if total_tonnage > 0 else 0.0
        )

        # 7-day energy trend
        energy_trend = []
        for offset in range(6, -1, -1):
            day = today_date - timedelta(days=offset)
            day_heats = [
                h for h in heats if timezone.localtime(h.created_at).date() == day
            ]
            d_energy = sum(float(h.energy_kwh or 0.0) for h in day_heats)
            d_tons = sum(float(h.tonnage or 0.0) for h in day_heats)
            energy_trend.append(
                {
                    "date": day.isoformat(),
                    "label": day.strftime("%d %b"),
                    "avg_kwh_per_ton": round(d_energy / d_tons, 1) if d_tons > 0 else 0.0,
                    "heat_count": len(day_heats),
                }
            )

        # Grade breakdown
        grade_breakdown = []
        for grade in VALID_GRADES:
            g_heats = [h for h in heats if h.target_grade == grade]
            grade_breakdown.append(
                {
                    "grade": grade,
                    "count": len(g_heats),
                    "pass_count": sum(
                        1 for h in g_heats if h.status == HeatBatch.STATUS_PASS
                    ),
                }
            )

        # Focus heat: latest flagged heat, else latest heat
        focus_obj = next(
            (h for h in heats if h.status == HeatBatch.STATUS_NEEDS_ADDITION),
            heats[0] if heats else None,
        )
        focus_heat = (
            HeatBatchSerializer(focus_obj, context={"request": request}).data
            if focus_obj
            else None
        )

        logs_qs = factory.summary_logs.all()
        summaries_sent = logs_qs.count()
        sent_count = logs_qs.filter(status=SummaryAlertLog.STATUS_SENT).count()
        mocked_count = logs_qs.filter(status=SummaryAlertLog.STATUS_MOCKED).count()
        latest_log = logs_qs.first()
        latest_summary_at = (
            timezone.localtime(latest_log.sent_at).isoformat() if latest_log else None
        )
        wa_meta = get_whatsapp_sandbox_meta()

        return Response(
            {
                "active_heats_today": active_heats_today,
                "total_heats": total_heats,
                "pass_count": pass_count,
                "needs_addition_count": needs_addition_count,
                "pass_rate_pct": pass_rate_pct,
                "avg_energy_kwh_per_ton": avg_energy_kwh_per_ton,
                "summaries_sent": summaries_sent,
                "sent_count": sent_count,
                "mocked_count": mocked_count,
                "whatsapp_mode": wa_meta["whatsapp_mode"],
                "latest_summary_at": latest_summary_at,
                "energy_trend": energy_trend,
                "grade_breakdown": grade_breakdown,
                "focus_heat": focus_heat,
            }
        )


class HeatListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        factory = _require_factory(request.user)
        qs = factory.heats.select_related("reading").order_by("-created_at", "-id")

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(heat_id__icontains=search)
                | Q(furnace_name__icontains=search)
                | Q(target_grade__icontains=search)
            )

        status_filter = (request.query_params.get("status") or "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)

        furnace_filter = (request.query_params.get("furnace") or "").strip()
        if furnace_filter:
            qs = qs.filter(furnace_name__icontains=furnace_filter)

        grade_filter = (request.query_params.get("grade") or "").strip()
        if grade_filter:
            qs = qs.filter(target_grade=grade_filter)

        serializer = HeatBatchSerializer(qs, many=True, context={"request": request})
        return Response(serializer.data)

    def post(self, request):
        serializer = HeatBatchSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        heat = serializer.save()
        return Response(
            HeatBatchSerializer(heat, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class HeatDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_heat(self, request, pk):
        return get_object_or_404(
            HeatBatch.objects.select_related("reading"),
            pk=pk,
            factory=request.user.factory,
        )

    def get(self, request, pk):
        heat = self._get_heat(request, pk)
        return Response(HeatBatchSerializer(heat, context={"request": request}).data)

    def patch(self, request, pk):
        heat = self._get_heat(request, pk)
        serializer = HeatBatchSerializer(
            heat, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(HeatBatchSerializer(updated, context={"request": request}).data)

    def delete(self, request, pk):
        heat = self._get_heat(request, pk)
        if request.user.is_demo and heat.is_seeded_demo:
            return Response(
                {
                    "detail": (
                        "Sample demo heats cannot be deleted. "
                        "Create a free account to manage your own records."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        heat.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class HeatUploadExcelView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        uploaded_file = request.FILES.get("file")
        if not uploaded_file:
            return Response(
                {"detail": "Please attach an .xlsx or .csv file under the 'file' field."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            result = process_heat_upload(request.user.factory, uploaded_file)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_200_OK)


class HeatSampleExcelView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        xlsx_bytes = generate_sample_excel_bytes()
        response = HttpResponse(
            xlsx_bytes,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="lohaguru_sample_heats.xlsx"'
        return response


class HeatAIOptimizeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        heat = get_object_or_404(
            HeatBatch.objects.select_related("reading"),
            pk=pk,
            factory=request.user.factory,
        )
        result = optimize_heat_with_ai(heat)
        heat.ai_suggestion = result
        heat.save(update_fields=["ai_suggestion"])
        return Response(result)


class SummaryPreviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        scope = request.query_params.get("scope", "today")
        factory = request.user.factory
        data = build_summary_data(factory, scope=scope)
        data.update(get_whatsapp_sandbox_meta())
        data["whatsapp_number"] = factory.whatsapp_number
        return Response(data)


class SummaryPdfView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        scope = request.query_params.get("scope", "today")
        download = request.query_params.get("download", "0") == "1"
        factory = request.user.factory
        summary_data = build_summary_data(factory, scope=scope)
        pdf_bytes = generate_summary_pdf(factory, summary_data)

        disposition = "attachment" if download else "inline"
        filename = f"lohaguru_summary_{summary_data['scope']}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'{disposition}; filename="{filename}"'
        return response


class WhatsAppSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        factory = request.user.factory
        payload = {"whatsapp_number": factory.whatsapp_number}
        payload.update(get_whatsapp_sandbox_meta())
        return Response(payload)

    def patch(self, request):
        factory = request.user.factory
        serializer = WhatsAppSettingsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        factory.whatsapp_number = serializer.validated_data["whatsapp_number"]
        factory.save(update_fields=["whatsapp_number"])

        payload = {"whatsapp_number": factory.whatsapp_number}
        payload.update(get_whatsapp_sandbox_meta())
        return Response(payload)


class WhatsAppSendSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        factory = request.user.factory
        scope = (request.data.get("scope") or "today").strip().lower()
        if scope not in {"today", "7d", "all"}:
            scope = "today"

        recipient_raw = (request.data.get("recipient_number") or factory.whatsapp_number or "").strip()
        if recipient_raw:
            num_check = WhatsAppSettingsSerializer(data={"whatsapp_number": recipient_raw})
            num_check.is_valid(raise_exception=True)
            recipient_number = num_check.validated_data["whatsapp_number"]
        else:
            recipient_number = ""

        summary_data = build_summary_data(factory, scope=scope)
        message_text = summary_data["whatsapp_text"]

        sid = settings.TWILIO_ACCOUNT_SID
        token = settings.TWILIO_AUTH_TOKEN
        from_num = settings.TWILIO_WHATSAPP_FROM

        if not (sid and token and from_num):
            effective_recipient = recipient_number or "WhatsApp Web (wa.me)"
            provider_note = (
                "Dry-run mode: logged as Mocked (Drafted). Use 'Open in WhatsApp' to share directly."
            )
            log = SummaryAlertLog.objects.create(
                factory=factory,
                scope=scope,
                recipient_number=effective_recipient,
                summary_text=message_text,
                status=SummaryAlertLog.STATUS_MOCKED,
                provider_note=provider_note,
            )
            return Response(
                {
                    "status": log.status,
                    "status_label": "Mocked (Dry-run)",
                    "provider_note": provider_note,
                    "log": SummaryAlertLogSerializer(log).data,
                }
            )

        if not recipient_number:
            return Response(
                {
                    "detail": (
                        "Please save a factory WhatsApp number (e.g. +919876543210) "
                        "or provide recipient_number."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        whatsapp_from = from_num if from_num.startswith("whatsapp:") else f"whatsapp:{from_num}"
        whatsapp_to = (
            recipient_number
            if recipient_number.startswith("whatsapp:")
            else f"whatsapp:{recipient_number}"
        )

        try:
            client = TwilioClient(sid, token)
            msg = client.messages.create(
                from_=whatsapp_from,
                to=whatsapp_to,
                body=message_text,
            )
            provider_note = f"Delivered via Twilio WhatsApp Sandbox (SID: {msg.sid})."
            log = SummaryAlertLog.objects.create(
                factory=factory,
                scope=scope,
                recipient_number=recipient_number,
                summary_text=message_text,
                status=SummaryAlertLog.STATUS_SENT,
                provider_note=provider_note,
            )
        except TwilioRestException as exc:
            if exc.code == 63015:
                provider_note = (
                    "Twilio Error 63015: Recipient has not joined the WhatsApp Sandbox or their "
                    "3-day sandbox session expired. Ask them to complete Step 1 (send the join code "
                    "to the Twilio Sandbox number) and retry."
                )
            else:
                provider_note = f"Twilio delivery failed (code {exc.code}): {exc.msg}"
            logger.warning("Twilio send failed for %s: %s", factory.name, provider_note)
            log = SummaryAlertLog.objects.create(
                factory=factory,
                scope=scope,
                recipient_number=recipient_number,
                summary_text=message_text,
                status=SummaryAlertLog.STATUS_FAILED,
                provider_note=provider_note,
            )
        except Exception as exc:
            provider_note = f"WhatsApp delivery error: {exc}"
            logger.warning("Unexpected Twilio error for %s: %s", factory.name, exc)
            log = SummaryAlertLog.objects.create(
                factory=factory,
                scope=scope,
                recipient_number=recipient_number,
                summary_text=message_text,
                status=SummaryAlertLog.STATUS_FAILED,
                provider_note=provider_note,
            )

        return Response(
            {
                "status": log.status,
                "provider_note": provider_note,
                "log": SummaryAlertLogSerializer(log).data,
            }
        )


class WhatsAppLogsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        logs = request.user.factory.summary_logs.order_by("-sent_at", "-id")[:50]
        return Response(SummaryAlertLogSerializer(logs, many=True).data)


class CopilotChatView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        message = (request.data.get("message") or "").strip()
        if not message:
            return Response(
                {"detail": "Message cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        history = request.data.get("history") or []
        if not isinstance(history, list):
            history = []
        result = chat_with_copilot(request.user.factory, message, history)
        return Response(result)

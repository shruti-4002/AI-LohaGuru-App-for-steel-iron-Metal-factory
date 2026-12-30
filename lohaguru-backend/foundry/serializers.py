"""
DRF Serializers for LohaGuru auth, heats, spectrometer readings, and WhatsApp logs.
"""

from __future__ import annotations

import re

from django.contrib.auth import authenticate
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .constants import VALID_GRADES
from .models import Factory, HeatBatch, SpectrometerReading, SummaryAlertLog, User
from .services import evaluate_heat, get_heat_status_label


def _coerce_float(value, field_label: str) -> float:
    try:
        num = float(str(value).strip())
    except (TypeError, ValueError):
        raise serializers.ValidationError(f"{field_label} must be a valid number.")
    return num


class UserProfileSerializer(serializers.ModelSerializer):
    factory_name = serializers.CharField(source="factory.name", read_only=True, default="")
    whatsapp_number = serializers.CharField(
        source="factory.whatsapp_number", read_only=True, default=""
    )

    class Meta:
        model = User
        fields = ["id", "email", "name", "factory_name", "whatsapp_number", "is_demo"]


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=6)
    factory_name = serializers.CharField(max_length=160)
    name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_factory_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Factory name cannot be empty.")
        return cleaned

    @transaction.atomic
    def create(self, validated_data):
        factory = Factory.objects.create(name=validated_data["factory_name"])
        user = User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            name=validated_data.get("name", "").strip(),
            factory=factory,
            is_demo=False,
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get("email", "").strip().lower()
        password = attrs.get("password", "")
        user = authenticate(email=email, password=password)
        if not user:
            raise serializers.ValidationError({"detail": "Invalid email or password."})
        if not user.is_active:
            raise serializers.ValidationError({"detail": "This account is inactive."})
        attrs["user"] = user
        return attrs


class SpectrometerReadingSerializer(serializers.ModelSerializer):
    carbon_pct = serializers.FloatField()
    silicon_pct = serializers.FloatField()
    manganese_pct = serializers.FloatField()
    sulphur_pct = serializers.FloatField()
    phosphorus_pct = serializers.FloatField()

    class Meta:
        model = SpectrometerReading
        fields = [
            "carbon_pct",
            "silicon_pct",
            "manganese_pct",
            "sulphur_pct",
            "phosphorus_pct",
        ]

    def validate(self, attrs):
        for field in (
            "carbon_pct",
            "silicon_pct",
            "manganese_pct",
            "sulphur_pct",
            "phosphorus_pct",
        ):
            val = _coerce_float(attrs.get(field), field)
            if val < 0 or val > 100:
                raise serializers.ValidationError({field: "Percentage must be between 0 and 100."})
            attrs[field] = round(val, 4)
        return attrs


class HeatBatchSerializer(serializers.ModelSerializer):
    reading = SpectrometerReadingSerializer()
    element_checks = serializers.SerializerMethodField()
    energy_per_ton = serializers.FloatField(read_only=True)
    status_label = serializers.SerializerMethodField()
    created_label = serializers.SerializerMethodField()

    class Meta:
        model = HeatBatch
        fields = [
            "id",
            "heat_id",
            "furnace_name",
            "target_grade",
            "status",
            "status_label",
            "energy_kwh",
            "tonnage",
            "energy_per_ton",
            "ai_suggestion",
            "is_seeded_demo",
            "created_at",
            "created_label",
            "reading",
            "element_checks",
        ]
        read_only_fields = ["id", "status", "ai_suggestion", "is_seeded_demo", "created_at"]

    def get_element_checks(self, obj: HeatBatch) -> list[dict]:
        _, checks = evaluate_heat(obj)
        return checks

    def get_status_label(self, obj: HeatBatch) -> str:
        return get_heat_status_label(obj)

    def get_created_label(self, obj: HeatBatch) -> str:
        if not obj.created_at:
            return ""
        return timezone.localtime(obj.created_at).strftime("%d %b %Y, %I:%M %p IST")

    def validate_target_grade(self, value: str) -> str:
        if value not in VALID_GRADES:
            raise serializers.ValidationError(
                f"Invalid target_grade. Must be one of: {', '.join(VALID_GRADES)}"
            )
        return value

    def validate_energy_kwh(self, value):
        num = _coerce_float(value, "energy_kwh")
        if num <= 0:
            raise serializers.ValidationError("energy_kwh must be greater than 0.")
        return round(num, 2)

    def validate_tonnage(self, value):
        num = _coerce_float(value, "tonnage")
        if num <= 0:
            raise serializers.ValidationError("tonnage must be greater than 0.")
        return round(num, 3)

    def validate_heat_id(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("heat_id cannot be empty.")
        request = self.context.get("request")
        factory = getattr(getattr(request, "user", None), "factory", None)
        if factory:
            qs = HeatBatch.objects.filter(factory=factory, heat_id=cleaned)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    f"Heat ID '{cleaned}' already exists for your factory."
                )
        return cleaned

    @transaction.atomic
    def create(self, validated_data):
        reading_data = validated_data.pop("reading")
        factory = self.context["request"].user.factory
        heat = HeatBatch.objects.create(factory=factory, **validated_data)
        SpectrometerReading.objects.create(heat_batch=heat, **reading_data)
        status_val, _ = evaluate_heat(heat)
        heat.status = status_val
        heat.save(update_fields=["status"])
        return heat

    @transaction.atomic
    def update(self, instance, validated_data):
        reading_data = validated_data.pop("reading", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if reading_data is not None:
            reading, _ = SpectrometerReading.objects.get_or_create(
                heat_batch=instance,
                defaults=reading_data,
            )
            for attr, val in reading_data.items():
                setattr(reading, attr, val)
            reading.save()

        status_val, _ = evaluate_heat(instance)
        instance.status = status_val
        instance.save(update_fields=["status"])
        return instance


class WhatsAppSettingsSerializer(serializers.Serializer):
    whatsapp_number = serializers.CharField(max_length=20, allow_blank=True)

    def validate_whatsapp_number(self, value: str) -> str:
        cleaned = value.strip().replace(" ", "")
        if not cleaned:
            return ""
        if not re.match(r"^\+[1-9]\d{6,14}$", cleaned):
            raise serializers.ValidationError(
                "Enter a valid E.164 WhatsApp number (e.g. +919876543210)."
            )
        return cleaned


class SummaryAlertLogSerializer(serializers.ModelSerializer):
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = SummaryAlertLog
        fields = [
            "id",
            "scope",
            "recipient_number",
            "summary_text",
            "status",
            "status_label",
            "provider_note",
            "sent_at",
        ]

    def get_status_label(self, obj: SummaryAlertLog) -> str:
        if obj.status == SummaryAlertLog.STATUS_SENT:
            return "Sent"
        if obj.status == SummaryAlertLog.STATUS_MOCKED:
            return "Mocked (Dry-run)"
        return "Failed"

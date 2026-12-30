"""
Factory-scoped Django ORM models for LohaGuru.
"""

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


class Factory(models.Model):
    name = models.CharField(max_length=160)
    whatsapp_number = models.CharField(
        max_length=20,
        blank=True,
        help_text="E.164 format e.g. +919876543210",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "Factories"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name


class UserManager(BaseUserManager):
    """Custom manager using email as the unique identifier."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self._create_user(email, password, **extra_fields)


class User(AbstractUser):
    username = None
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=120, blank=True)
    factory = models.ForeignKey(
        Factory,
        on_delete=models.CASCADE,
        related_name="users",
        null=True,
        blank=True,
    )
    is_demo = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def __str__(self) -> str:
        return self.email


class HeatBatch(models.Model):
    STATUS_PASS = "PASS"
    STATUS_NEEDS_ADDITION = "NEEDS_ADDITION"
    STATUS_CHOICES = [
        (STATUS_PASS, "PASS"),
        (STATUS_NEEDS_ADDITION, "NEEDS_ADDITION"),
    ]

    GRADE_SG_400 = "SG Iron 400/15"
    GRADE_SG_500 = "SG Iron 500/7"
    GRADE_MILD_STEEL = "Mild Steel Grade A"
    GRADE_CHOICES = [
        (GRADE_SG_400, "SG Iron 400/15"),
        (GRADE_SG_500, "SG Iron 500/7"),
        (GRADE_MILD_STEEL, "Mild Steel Grade A"),
    ]

    factory = models.ForeignKey(
        Factory,
        on_delete=models.CASCADE,
        related_name="heats",
    )
    heat_id = models.CharField(max_length=64)
    furnace_name = models.CharField(max_length=100)
    target_grade = models.CharField(max_length=64, choices=GRADE_CHOICES)
    status = models.CharField(
        max_length=24,
        choices=STATUS_CHOICES,
        default=STATUS_NEEDS_ADDITION,
    )
    energy_kwh = models.FloatField()
    tonnage = models.FloatField()
    ai_suggestion = models.JSONField(null=True, blank=True)
    is_seeded_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["factory", "heat_id"],
                name="unique_heat_id_per_factory",
            )
        ]
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.heat_id} ({self.target_grade})"

    @property
    def energy_per_ton(self) -> float:
        if not self.tonnage:
            return 0.0
        return round(self.energy_kwh / self.tonnage, 2)


class SpectrometerReading(models.Model):
    heat_batch = models.OneToOneField(
        HeatBatch,
        on_delete=models.CASCADE,
        related_name="reading",
    )
    carbon_pct = models.FloatField()
    silicon_pct = models.FloatField()
    manganese_pct = models.FloatField()
    sulphur_pct = models.FloatField()
    phosphorus_pct = models.FloatField()

    def __str__(self) -> str:
        return f"Reading for {self.heat_batch.heat_id}"


class SummaryAlertLog(models.Model):
    SCOPE_TODAY = "today"
    SCOPE_7D = "7d"
    SCOPE_ALL = "all"
    SCOPE_CHOICES = [
        (SCOPE_TODAY, "Today"),
        (SCOPE_7D, "Last 7 Days"),
        (SCOPE_ALL, "All Heats"),
    ]

    STATUS_SENT = "SENT"
    STATUS_MOCKED = "MOCKED"
    STATUS_FAILED = "FAILED"
    STATUS_CHOICES = [
        (STATUS_SENT, "SENT"),
        (STATUS_MOCKED, "MOCKED"),
        (STATUS_FAILED, "FAILED"),
    ]

    factory = models.ForeignKey(
        Factory,
        on_delete=models.CASCADE,
        related_name="summary_logs",
    )
    scope = models.CharField(max_length=16, choices=SCOPE_CHOICES, default=SCOPE_TODAY)
    recipient_number = models.CharField(max_length=32)
    summary_text = models.TextField()
    status = models.CharField(max_length=16, choices=STATUS_CHOICES)
    provider_note = models.TextField(blank=True)
    sent_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-sent_at", "-id"]

    def __str__(self) -> str:
        return f"{self.factory.name} [{self.status}] -> {self.recipient_number}"

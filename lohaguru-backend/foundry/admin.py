from django.contrib import admin
from .models import Factory, HeatBatch, SpectrometerReading, SummaryAlertLog, User

admin.site.register(Factory)
admin.site.register(User)
admin.site.register(HeatBatch)
admin.site.register(SpectrometerReading)
admin.site.register(SummaryAlertLog)

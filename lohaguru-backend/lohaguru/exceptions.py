"""
Custom JSON exception and error handlers so API clients never receive raw HTML 500s.
"""

import logging

from django.http import JsonResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def json_exception_handler(exc, context):
    """Delegate to DRF's handler first; fall back to clean JSON 500 on unhandled errors."""
    response = exception_handler(exc, context)
    if response is not None:
        return response

    logger.exception("Unhandled API exception", exc_info=exc)
    return Response(
        {"detail": "An unexpected server error occurred. Please try again."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def json_404_handler(request, exception=None):
    return JsonResponse({"detail": "Not found."}, status=404)


def json_500_handler(request):
    return JsonResponse({"detail": "Internal server error."}, status=500)

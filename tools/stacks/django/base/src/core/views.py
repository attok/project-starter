from django.http import HttpRequest, JsonResponse


def health(request: HttpRequest) -> JsonResponse:
    """GET /api/health, used by smoke tests and deploy checks."""
    return JsonResponse({"status": "ok"})

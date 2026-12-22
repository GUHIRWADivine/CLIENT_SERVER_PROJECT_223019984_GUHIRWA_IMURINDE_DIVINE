import uuid

from django.db import IntegrityError
from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import OwnerApplication, User
from .serializers import SyncSerializer


class SyncAuthView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = SyncSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        uid = uuid.UUID(str(request.user.supabase_uid))
        try:
            user, created = User.objects.get_or_create(
                supabase_uid=uid,
                defaults={
                    "email": request.user.email,
                    "role": User.Role.RENTER,
                },
            )
        except IntegrityError:
            raise ValidationError(
                {"email": "This email is already associated with another account."}
            )

        if not created and user.email != request.user.email:
            user.email = request.user.email
            user.save(update_fields=["email"])

        application = None
        if (
            data.validated_data["owner_application"]
            and user.role == User.Role.RENTER
        ):
            with transaction.atomic():
                application, _ = OwnerApplication.objects.get_or_create(user=user)

        response_data = {"id": str(user.id), "email": user.email, "role": user.role}
        if application is not None:
            response_data["owner_application_status"] = application.status

        return Response(
            response_data,
            status=status.HTTP_200_OK,
        )

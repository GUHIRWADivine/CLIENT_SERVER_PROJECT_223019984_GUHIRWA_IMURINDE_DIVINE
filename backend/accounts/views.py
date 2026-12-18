import uuid
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from .models import User
from .serializers import SyncSerializer

class SyncAuthView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        data = SyncSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        uid = uuid.UUID(str(request.user.supabase_uid))
        user, created = User.objects.get_or_create(
            supabase_uid=uid,
            defaults={"email": request.user.email,
                      "role": data.validated_data.get("role", User.Role.RENTER)},
        )
        if not created and user.email != request.user.email:
            user.email = request.user.email
            user.save(update_fields=["email"])
        return Response({"id": str(user.id), "email": user.email, "role": user.role},
                        status=status.HTTP_200_OK)

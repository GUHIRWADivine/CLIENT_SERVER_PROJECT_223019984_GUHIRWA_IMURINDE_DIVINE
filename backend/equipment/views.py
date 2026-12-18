from rest_framework import viewsets, permissions
from rest_framework.exceptions import PermissionDenied
from .models import Equipment
from .serializers import EquipmentSerializer
from .permissions import IsOwnerOrReadOnly

class EquipmentViewSet(viewsets.ModelViewSet):
    serializer_class = EquipmentSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]

    def get_queryset(self):
        return Equipment.objects.select_related("owner").all()

    def perform_create(self, serializer):
        if self.request.user.role not in ("owner", "admin"):
            raise PermissionDenied("Only equipment owners can create equipment.")
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        if self.request.user.role not in ("owner", "admin"):
            raise PermissionDenied("Only owners can update equipment.")
        serializer.save()

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers, viewsets, permissions
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from equipment.models import Equipment
from .models import Rental
from .serializers import RentalSerializer


class AvailabilityQuerySerializer(serializers.Serializer):
    start = serializers.DateField()
    end = serializers.DateField()

    def validate(self, attrs):
        if attrs["end"] < attrs["start"]:
            raise serializers.ValidationError(
                {"end": "End date must be on or after start date."}
            )
        return attrs


class RentalViewSet(viewsets.ModelViewSet):
    serializer_class = RentalSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Rental.objects.select_related("equipment", "renter")
        if self.request.user.role == "admin":
            return qs
        if self.request.user.role not in ("owner", "renter"):
            return qs.none()
        if self.request.user.role == "owner":
            return qs.filter(equipment__owner=self.request.user)
        return qs.filter(renter=self.request.user)

    def create(self, request, *args, **kwargs):
        equipment_id = request.data.get("equipment")
        if isinstance(equipment_id, int) and not isinstance(equipment_id, bool):
            valid_id = equipment_id
        elif isinstance(equipment_id, str) and equipment_id.isdecimal():
            valid_id = int(equipment_id)
        else:
            valid_id = None

        if valid_id is not None and not Equipment.objects.filter(pk=valid_id).exists():
            raise NotFound("Equipment not found.")
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        if self.request.user.role != "renter":
            raise PermissionDenied("Only renters can create bookings.")
        equipment_id = self.request.data.get("equipment")
        equipment = get_object_or_404(Equipment, pk=equipment_id)
        start = serializer.validated_data["start_date"]
        end = serializer.validated_data["end_date"]
        if end <= start:
            raise ValidationError({"end_date": "End date must be after start date."})
        with transaction.atomic():
            # PostgreSQL locks this equipment row to serialize bookings for it.
            Equipment.objects.select_for_update().get(pk=equipment.pk)
            conflict = Rental.objects.filter(
                equipment=equipment,
                status__in=[Rental.Status.PENDING, Rental.Status.CONFIRMED],
                start_date__lte=end,
                end_date__gte=start,
            ).exists()
            if conflict:
                raise ValidationError(
                    {"detail": "These dates are already booked. Please choose different dates."}
                )
            serializer.save(equipment=equipment, renter=self.request.user)

    def perform_update(self, serializer):
        rental = self.get_object()
        if self.request.user.role == "renter" and rental.renter_id != self.request.user.id:
            raise PermissionDenied("You can only update your own bookings.")
        if self.request.user.role == "owner" and rental.equipment.owner_id != self.request.user.id:
            raise PermissionDenied("You can only manage bookings for your equipment.")
        # Only cancellation is exposed as a state change; date/equipment edits are blocked.
        status_value = self.request.data.get("status")
        if status_value != Rental.Status.CANCELLED:
            raise ValidationError({"status": "The only supported rental update is cancellation."})
        rental.status = Rental.Status.CANCELLED
        rental.save(update_fields=["status"])
        serializer.instance = rental

    def perform_destroy(self, instance):
        if self.request.user.role == "renter" and instance.renter_id != self.request.user.id:
            raise PermissionDenied("You can only cancel your own bookings.")
        if self.request.user.role == "owner" and instance.equipment.owner_id != self.request.user.id:
            raise PermissionDenied("You can only manage bookings for your equipment.")
        instance.status = Rental.Status.CANCELLED
        instance.save(update_fields=["status"])

class AvailabilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, equipment_id):
        equipment = get_object_or_404(Equipment, pk=equipment_id)
        query = AvailabilityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        start = query.validated_data["start"]
        end = query.validated_data["end"]
        bookings = Rental.objects.filter(
            equipment=equipment,
            status__in=[Rental.Status.PENDING, Rental.Status.CONFIRMED],
            start_date__lte=end,
            end_date__gte=start,
        ).values("start_date", "end_date")
        return Response({"equipment": equipment.id, "booked_ranges": list(bookings)})

class RevenueView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        if request.user.role not in ("owner", "admin"):
            raise PermissionDenied("Only owners can view revenue analytics.")
        qs = Equipment.objects.all() if request.user.role == "admin" else Equipment.objects.filter(owner=request.user)
        rows = []
        for item in qs:
            total_days = 0
            for rental in item.rentals.filter(status="confirmed"):
                total_days += (rental.end_date - rental.start_date).days + 1
            rows.append({
                "equipment_id": item.id,
                "equipment_name": item.name,
                "confirmed_rental_days": total_days,
                "revenue": str(item.daily_rate * total_days),
            })
        return Response(rows)

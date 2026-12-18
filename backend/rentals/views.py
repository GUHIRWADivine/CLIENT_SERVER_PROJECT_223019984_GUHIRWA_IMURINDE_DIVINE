from django.db import transaction, IntegrityError
from django.db.models import Sum, F, ExpressionWrapper, DurationField, DecimalField
from django.db.models.functions import ExtractDay
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from equipment.models import Equipment
from accounts.models import User
from .models import Rental
from .serializers import RentalSerializer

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

    def perform_create(self, serializer):
        if self.request.user.role != "renter":
            raise PermissionDenied("Only renters can create bookings.")
        equipment_id = self.request.data.get("equipment")
        equipment = get_object_or_404(Equipment, pk=equipment_id)
        start = serializer.validated_data["start_date"]
        end = serializer.validated_data["end_date"]
        if end <= start:
            raise ValidationError({"end_date": "End date must be after start date."})
        try:
            with transaction.atomic():
                # Serializes booking attempts for the same equipment.
                Equipment.objects.select_for_update().get(pk=equipment.pk)
                conflict = Rental.objects.filter(
                    equipment=equipment,
                    status__in=[Rental.Status.PENDING, Rental.Status.CONFIRMED],
                    start_date__lte=end,
                    end_date__gte=start,
                ).exists()
                if conflict:
                    raise ValidationError({"detail": "These dates are already booked. Please choose different dates."})
                serializer.save(equipment=equipment, renter=self.request.user)
        except IntegrityError:
            raise ValidationError({"detail": "These dates are already booked. Please choose different dates."})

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
        start = request.query_params.get("start")
        end = request.query_params.get("end")
        if not start or not end or end < start:
            return Response({"detail": "Provide valid start and end dates."}, status=400)
        bookings = Rental.objects.filter(
            equipment=equipment, status__in=["pending", "confirmed"],
            start_date__lte=end, end_date__gte=start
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

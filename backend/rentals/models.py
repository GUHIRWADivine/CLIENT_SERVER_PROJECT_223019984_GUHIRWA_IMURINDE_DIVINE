from django.db import models
from django.db.models import Q, F, Func, Value
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import DateRangeField, RangeOperators
from equipment.models import Equipment
from accounts.models import User

class Rental(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    equipment = models.ForeignKey(Equipment, on_delete=models.PROTECT, related_name="rentals")
    renter = models.ForeignKey(User, on_delete=models.PROTECT, related_name="rentals")
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.CONFIRMED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(end_date__gt=F("start_date")), name="rental_end_after_start"),
            ExclusionConstraint(
                name="no_overlapping_active_rentals_per_equipment",
                expressions=[
                    (F("equipment"), RangeOperators.EQUAL),
                    (Func(F("start_date"), F("end_date"), Value("[]"), function="daterange", output_field=DateRangeField()), RangeOperators.OVERLAPS),
                ],
                condition=Q(status__in=["pending", "confirmed"]),
            ),
        ]

    def __str__(self):
        return f"{self.equipment.name}: {self.start_date} to {self.end_date}"

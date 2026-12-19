from django.db import models
from django.db.models import Q, F
from django.core.exceptions import ValidationError

from equipment.models import Equipment
from accounts.models import User


class Rental(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    equipment = models.ForeignKey(
        Equipment,
        on_delete=models.PROTECT,
        related_name="rentals"
    )
    renter = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="rentals"
    )
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.CONFIRMED
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__gt=F("start_date")),
                name="rental_end_after_start"
            ),
        ]

    def clean(self):
        super().clean()

        if self.end_date <= self.start_date:
            raise ValidationError({
                "end_date": "End date must be after start date."
            })

        if self.status in [self.Status.PENDING, self.Status.CONFIRMED]:
            overlapping = Rental.objects.filter(
                equipment=self.equipment,
                status__in=[self.Status.PENDING, self.Status.CONFIRMED],
                start_date__lte=self.end_date,
                end_date__gte=self.start_date,
            )

            if self.pk:
                overlapping = overlapping.exclude(pk=self.pk)

            if overlapping.exists():
                raise ValidationError(
                    "This equipment is already rented during these dates."
                )

    def __str__(self):
        return f"{self.equipment.name}: {self.start_date} to {self.end_date}"
from rest_framework import serializers
from .models import Rental

class RentalSerializer(serializers.ModelSerializer):
    renter_email = serializers.EmailField(source="renter.email", read_only=True)
    equipment_name = serializers.CharField(source="equipment.name", read_only=True)

    class Meta:
        model = Rental
        fields = ["id", "equipment", "equipment_name", "renter", "renter_email", "start_date", "end_date", "status", "created_at"]
        read_only_fields = ["id", "renter", "renter_email", "equipment_name", "status", "created_at"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"end_date": "End date must be after start date."})
        return attrs

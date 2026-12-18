from rest_framework import serializers
from .models import Equipment

class EquipmentSerializer(serializers.ModelSerializer):
    owner_email = serializers.EmailField(source="owner.email", read_only=True)

    class Meta:
        model = Equipment
        fields = ["id", "name", "description", "category", "daily_rate", "location", "image_url", "owner", "owner_email", "created_at"]
        read_only_fields = ["id", "owner", "owner_email", "created_at"]

    def validate_daily_rate(self, value):
        if value <= 0:
            raise serializers.ValidationError("Daily rate must be greater than zero.")
        return value

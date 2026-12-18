from rest_framework import serializers
from .models import User

class SyncSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[User.Role.OWNER, User.Role.RENTER], required=False)

from rest_framework import serializers

class SyncSerializer(serializers.Serializer):
    owner_application = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        if "role" in self.initial_data:
            raise serializers.ValidationError(
                {"role": "Role assignment is not permitted during authentication sync."}
            )
        return attrs

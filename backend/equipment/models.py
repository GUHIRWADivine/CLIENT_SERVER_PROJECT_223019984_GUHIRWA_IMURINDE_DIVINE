from django.db import models
from accounts.models import User

class Equipment(models.Model):
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name="equipment")
    name = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=80, blank=True)
    daily_rate = models.DecimalField(max_digits=10, decimal_places=2)
    location = models.CharField(max_length=160, blank=True)
    image_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name

from django.core.management.base import BaseCommand
from accounts.models import User
from equipment.models import Equipment
from rentals.models import Rental
from datetime import date, timedelta
from decimal import Decimal
import uuid

class Command(BaseCommand):
    help = "Create demo users, 10 equipment records and sample rentals."

    def handle(self, *args, **kwargs):
        owner, _ = User.objects.get_or_create(
            supabase_uid=uuid.uuid5(uuid.NAMESPACE_DNS, "demo-owner@example.com"),
            defaults={"email": "demo-owner@example.com", "role": "owner"},
        )
        renter, _ = User.objects.get_or_create(
            supabase_uid=uuid.uuid5(uuid.NAMESPACE_DNS, "demo-renter@example.com"),
            defaults={"email": "demo-renter@example.com", "role": "renter"},
        )
        items = [
            ("John Deere Tractor", "Tractor", "85.00"),
            ("Kubota Mini Excavator", "Excavator", "120.00"),
            ("Combine Harvester", "Harvester", "240.00"),
            ("Disc Harrow", "Tillage", "45.00"),
            ("Seed Drill", "Planting", "55.00"),
            ("Water Pump", "Irrigation", "25.00"),
            ("Rotary Tiller", "Tillage", "35.00"),
            ("Boom Sprayer", "Sprayer", "65.00"),
            ("Baler", "Baler", "95.00"),
            ("Farm Trailer", "Transport", "30.00"),
        ]
        created = []
        for name, category, rate in items:
            obj, _ = Equipment.objects.get_or_create(
                owner=owner, name=name,
                defaults={"category": category, "daily_rate": Decimal(rate), "location": "Butare, Rwanda"},
            )
            created.append(obj)
        if not Rental.objects.exists():
            today = date.today()
            Rental.objects.create(equipment=created[0], renter=renter, start_date=today + timedelta(days=2), end_date=today + timedelta(days=4))
            Rental.objects.create(equipment=created[1], renter=renter, start_date=today + timedelta(days=7), end_date=today + timedelta(days=9))
        self.stdout.write(self.style.SUCCESS("Created 10 demo equipment records and sample rentals."))

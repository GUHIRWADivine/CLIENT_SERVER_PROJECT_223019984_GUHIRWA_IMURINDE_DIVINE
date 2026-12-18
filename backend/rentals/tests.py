from datetime import date, timedelta
from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from accounts.models import User
from equipment.models import Equipment
from rentals.models import Rental
import uuid

class RentalAPITests(TestCase):
    def setUp(self):
        self.owner = User.objects.create(supabase_uid=uuid.uuid4(), email="owner@test.com", role="owner")
        self.renter = User.objects.create(supabase_uid=uuid.uuid4(), email="renter@test.com", role="renter")
        self.other = User.objects.create(supabase_uid=uuid.uuid4(), email="other@test.com", role="owner")
        self.equipment = Equipment.objects.create(owner=self.owner, name="Tractor", daily_rate=Decimal("50.00"))
        self.client = APIClient()
        self.client.force_authenticate(user=self.renter)
        self.start = date.today() + timedelta(days=10)
        self.end = self.start + timedelta(days=2)

    def test_renter_can_book(self):
        response = self.client.post("/api/rentals/", {
            "equipment": self.equipment.id, "start_date": str(self.start), "end_date": str(self.end)
        }, format="json")
        self.assertEqual(response.status_code, 201)

    def test_end_must_be_after_start(self):
        response = self.client.post("/api/rentals/", {
            "equipment": self.equipment.id, "start_date": str(self.end), "end_date": str(self.start)
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_overlapping_booking_rejected(self):
        Rental.objects.create(equipment=self.equipment, renter=self.other, start_date=self.start, end_date=self.end)
        response = self.client.post("/api/rentals/", {
            "equipment": self.equipment.id, "start_date": str(self.start + timedelta(days=1)),
            "end_date": str(self.end + timedelta(days=1))
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_owner_cannot_create_rental(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post("/api/rentals/", {
            "equipment": self.equipment.id, "start_date": str(self.start), "end_date": str(self.end)
        }, format="json")
        self.assertEqual(response.status_code, 403)

    def test_renter_cannot_create_equipment(self):
        response = self.client.post("/api/equipment/", {"name": "Plough", "daily_rate": "10.00"}, format="json")
        self.assertEqual(response.status_code, 403)

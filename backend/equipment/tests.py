import uuid
from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from equipment.models import Equipment


class EquipmentPermissionTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="owner@example.com",
            role=User.Role.OWNER,
        )
        self.renter = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="renter@example.com",
            role=User.Role.RENTER,
        )
        self.equipment = Equipment.objects.create(
            owner=self.owner,
            name="Tractor",
            daily_rate=Decimal("50.00"),
        )
        self.client = APIClient()

    def test_owner_can_create_equipment(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            "/api/equipment/",
            {"name": "Seeder", "daily_rate": "30.00"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Equipment.objects.get(name="Seeder").owner, self.owner)

    def test_renter_cannot_create_equipment(self):
        self.client.force_authenticate(user=self.renter)

        response = self.client.post(
            "/api/equipment/",
            {"name": "Seeder", "daily_rate": "30.00"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_unauthenticated_equipment_request_is_rejected(self):
        response = self.client.get("/api/equipment/")

        self.assertEqual(response.status_code, 401)

    def test_renter_can_browse_equipment(self):
        self.client.force_authenticate(user=self.renter)

        response = self.client.get("/api/equipment/")

        self.assertEqual(response.status_code, 200)

    def test_owner_cannot_edit_or_delete_another_owners_equipment(self):
        other_owner = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="other-owner@example.com",
            role=User.Role.OWNER,
        )
        self.client.force_authenticate(user=other_owner)

        update_response = self.client.patch(
            f"/api/equipment/{self.equipment.id}/",
            {"name": "Changed tractor"},
            format="json",
        )
        delete_response = self.client.delete(f"/api/equipment/{self.equipment.id}/")

        self.assertEqual(update_response.status_code, 403)
        self.assertEqual(delete_response.status_code, 403)
        self.assertTrue(Equipment.objects.filter(pk=self.equipment.id).exists())

    def test_missing_equipment_returns_404(self):
        self.client.force_authenticate(user=self.renter)

        response = self.client.get("/api/equipment/999999/")

        self.assertEqual(response.status_code, 404)

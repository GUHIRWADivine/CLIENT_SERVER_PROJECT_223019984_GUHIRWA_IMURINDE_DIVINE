import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from decimal import Decimal
from importlib import import_module
from threading import Barrier
from unittest import skipUnless

from django.db import close_old_connections, connection
from django.test import SimpleTestCase, TestCase, TransactionTestCase
from rest_framework.test import APIClient

from accounts.models import User
from equipment.models import Equipment
from rentals.models import Rental


legacy_rental_migration = import_module(
    "rentals.migrations.0002_import_legacy_supabase_rentals"
)


class LegacyRentalMigrationStatusTests(SimpleTestCase):
    def test_import_preserves_supported_legacy_statuses(self):
        for status in ("pending", "confirmed", "cancelled"):
            with self.subTest(status=status):
                self.assertEqual(
                    legacy_rental_migration.normalize_legacy_status(status),
                    status,
                )

    def test_import_normalizes_status_case_and_whitespace(self):
        self.assertEqual(
            legacy_rental_migration.normalize_legacy_status(" CANCELLED "),
            "cancelled",
        )

    def test_import_rejects_missing_or_unsupported_statuses(self):
        for status in (None, "", "complete"):
            with self.subTest(status=status):
                with self.assertRaises(RuntimeError):
                    legacy_rental_migration.normalize_legacy_status(status)


class RentalAPITests(TestCase):
    def setUp(self):
        self.owner = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="owner@test.com",
            role=User.Role.OWNER,
        )
        self.renter = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="renter@test.com",
            role=User.Role.RENTER,
        )
        self.other = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="other@test.com",
            role=User.Role.RENTER,
        )
        self.equipment = Equipment.objects.create(
            owner=self.owner,
            name="Tractor",
            daily_rate=Decimal("50.00"),
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.renter)
        self.start = date.today() + timedelta(days=10)
        self.end = self.start + timedelta(days=2)

    def booking_data(self, equipment=None, start=None, end=None):
        return {
            "equipment": equipment or self.equipment.id,
            "start_date": str(start or self.start),
            "end_date": str(end or self.end),
        }

    def test_renter_can_book(self):
        response = self.client.post(
            "/api/rentals/",
            self.booking_data(),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Rental.objects.get().renter, self.renter)

    def test_renter_cannot_book_on_behalf_of_another_user(self):
        response = self.client.post(
            "/api/rentals/",
            {**self.booking_data(), "renter": str(self.other.id)},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Rental.objects.get().renter, self.renter)

    def test_end_must_be_after_start(self):
        response = self.client.post(
            "/api/rentals/",
            self.booking_data(start=self.end, end=self.start),
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_overlapping_booking_rejected(self):
        Rental.objects.create(
            equipment=self.equipment,
            renter=self.other,
            start_date=self.start,
            end_date=self.end,
        )

        response = self.client.post(
            "/api/rentals/",
            self.booking_data(
                start=self.start + timedelta(days=1),
                end=self.end + timedelta(days=1),
            ),
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("already booked", response.data["detail"])

    def test_missing_equipment_returns_404(self):
        response = self.client.post(
            "/api/rentals/",
            self.booking_data(equipment=999999),
            format="json",
        )

        self.assertEqual(response.status_code, 404)

    def test_owner_cannot_create_rental(self):
        self.client.force_authenticate(user=self.owner)

        response = self.client.post(
            "/api/rentals/",
            self.booking_data(),
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_unauthenticated_rental_request_is_rejected(self):
        self.client.force_authenticate(user=None)

        response = self.client.get("/api/rentals/")

        self.assertEqual(response.status_code, 401)

    def test_renter_cannot_modify_another_renters_rental(self):
        rental = Rental.objects.create(
            equipment=self.equipment,
            renter=self.other,
            start_date=self.start,
            end_date=self.end,
        )

        response = self.client.patch(
            f"/api/rentals/{rental.id}/",
            {"status": Rental.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        rental.refresh_from_db()
        self.assertEqual(rental.status, Rental.Status.CONFIRMED)

    def test_cancelled_rental_is_not_returned_as_booked_or_blocking(self):
        Rental.objects.create(
            equipment=self.equipment,
            renter=self.other,
            start_date=self.start,
            end_date=self.end,
            status=Rental.Status.CANCELLED,
        )

        availability = self.client.get(
            f"/api/equipment/{self.equipment.id}/availability/",
            {"start": str(self.start), "end": str(self.end)},
        )
        booking = self.client.post(
            "/api/rentals/",
            self.booking_data(),
            format="json",
        )

        self.assertEqual(availability.status_code, 200)
        self.assertEqual(availability.data["booked_ranges"], [])
        self.assertEqual(booking.status_code, 201)

    def test_availability_rejects_invalid_dates(self):
        response = self.client.get(
            f"/api/equipment/{self.equipment.id}/availability/",
            {"start": "not-a-date", "end": "also-not-a-date"},
        )

        self.assertEqual(response.status_code, 400)


@skipUnless(
    connection.vendor == "postgresql" and connection.features.has_select_for_update,
    "Concurrent booking locking is supported by PostgreSQL only.",
)
class ConcurrentBookingTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        self.owner = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="concurrent-owner@test.com",
            role=User.Role.OWNER,
        )
        self.renters = [
            User.objects.create(
                supabase_uid=uuid.uuid4(),
                email=f"concurrent-renter-{index}@test.com",
                role=User.Role.RENTER,
            )
            for index in range(2)
        ]
        self.equipment = Equipment.objects.create(
            owner=self.owner,
            name="Concurrent Tractor",
            daily_rate=Decimal("50.00"),
        )
        self.start = date.today() + timedelta(days=20)
        self.end = self.start + timedelta(days=2)

    def test_only_one_conflicting_concurrent_booking_succeeds(self):
        barrier = Barrier(2)

        def book(renter):
            close_old_connections()
            client = APIClient()
            client.force_authenticate(user=renter)
            barrier.wait(timeout=10)
            response = client.post(
                "/api/rentals/",
                {
                    "equipment": self.equipment.id,
                    "start_date": str(self.start),
                    "end_date": str(self.end),
                },
                format="json",
            )
            close_old_connections()
            return response.status_code

        with ThreadPoolExecutor(max_workers=2) as executor:
            responses = list(executor.map(book, self.renters))

        self.assertCountEqual(responses, [201, 400])
        self.assertEqual(Rental.objects.filter(equipment=self.equipment).count(), 1)

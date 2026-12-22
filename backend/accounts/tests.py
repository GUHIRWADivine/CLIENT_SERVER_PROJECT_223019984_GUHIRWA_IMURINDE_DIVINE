import uuid

from django.contrib import admin
from django.contrib.messages.storage.fallback import FallbackStorage
from django.test import TestCase
from django.test import RequestFactory
from rest_framework.test import APIClient

from .admin import FarmRentUserAdmin, OwnerApplicationAdmin
from .authentication import SupabaseIdentity
from .models import OwnerApplication, User


class AuthSyncTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.uid = uuid.uuid4()
        self.identity = SupabaseIdentity(str(self.uid), "new-user@example.com")
        self.client.force_authenticate(user=self.identity)

    def test_new_synced_user_defaults_to_renter(self):
        response = self.client.post("/api/auth/sync/", {}, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["role"], User.Role.RENTER)
        self.assertEqual(User.objects.get(supabase_uid=self.uid).role, User.Role.RENTER)

    def test_sync_rejects_client_supplied_role(self):
        response = self.client.post(
            "/api/auth/sync/",
            {"role": User.Role.OWNER},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(supabase_uid=self.uid).exists())

    def test_sync_preserves_existing_owner_role(self):
        owner = User.objects.create(
            supabase_uid=self.uid,
            email="new-user@example.com",
            role=User.Role.OWNER,
        )

        response = self.client.post("/api/auth/sync/", {}, format="json")

        self.assertEqual(response.status_code, 200)
        owner.refresh_from_db()
        self.assertEqual(owner.role, User.Role.OWNER)

    def test_owner_application_keeps_new_account_as_renter(self):
        response = self.client.post(
            "/api/auth/sync/",
            {"owner_application": True},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["role"], User.Role.RENTER)
        self.assertEqual(
            response.data["owner_application_status"],
            OwnerApplication.Status.PENDING,
        )
        self.assertEqual(
            OwnerApplication.objects.get(user__supabase_uid=self.uid).status,
            OwnerApplication.Status.PENDING,
        )

    def test_owner_application_request_is_idempotent(self):
        for _ in range(2):
            response = self.client.post(
                "/api/auth/sync/",
                {"owner_application": True},
                format="json",
            )
            self.assertEqual(response.status_code, 200)

        self.assertEqual(OwnerApplication.objects.count(), 1)
        self.assertEqual(User.objects.get(supabase_uid=self.uid).role, User.Role.RENTER)

    def test_owner_application_flag_must_be_boolean(self):
        response = self.client.post(
            "/api/auth/sync/",
            {"owner_application": "not-a-boolean"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(supabase_uid=self.uid).exists())
        self.assertEqual(OwnerApplication.objects.count(), 0)

    def test_only_authorized_admin_can_approve_owner_application(self):
        renter = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="applicant@example.com",
            role=User.Role.RENTER,
        )
        application = OwnerApplication.objects.create(user=renter)
        unauthorized = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="not-admin@example.com",
            role=User.Role.RENTER,
            is_staff=True,
        )
        authorized = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="admin@example.com",
            role=User.Role.ADMIN,
            is_staff=True,
        )
        model_admin = OwnerApplicationAdmin(OwnerApplication, admin.site)

        self.assertFalse(model_admin.has_view_permission(
            self._admin_request(unauthorized)
        ))

        request = self._admin_request(authorized)
        model_admin.approve_applications(
            request,
            OwnerApplication.objects.filter(pk=application.pk),
        )
        renter.refresh_from_db()
        application.refresh_from_db()
        self.assertEqual(renter.role, User.Role.OWNER)
        self.assertEqual(application.status, OwnerApplication.Status.APPROVED)
        self.assertEqual(application.reviewed_by, authorized)

    @staticmethod
    def _admin_request(user):
        request = RequestFactory().post("/admin/accounts/ownerapplication/")
        request.user = user
        request.session = {}
        request._messages = FallbackStorage(request)
        return request

    def test_create_superuser_persists_trusted_admin_flags(self):
        user = User.objects.create_superuser(
            email="admin@example.com",
            supabase_uid=uuid.uuid4(),
            password="secure-test-password",
        )

        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_superuser)
        self.assertEqual(user.role, User.Role.ADMIN)
        self.assertTrue(user.check_password("secure-test-password"))


class UserAdminSecurityTests(TestCase):
    def setUp(self):
        self.user_admin = FarmRentUserAdmin(User, admin.site)
        self.staff_renter = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="staff-renter@example.com",
            role=User.Role.RENTER,
            is_staff=True,
        )
        self.authorized_admin = User.objects.create(
            supabase_uid=uuid.uuid4(),
            email="authorized-admin@example.com",
            role=User.Role.ADMIN,
            is_staff=True,
        )

    def test_staff_without_admin_role_cannot_access_user_admin(self):
        request = AuthSyncTests._admin_request(self.staff_renter)

        self.assertFalse(self.user_admin.has_module_permission(request))
        self.assertFalse(self.user_admin.has_view_permission(request))
        self.assertFalse(self.user_admin.has_change_permission(request))

    def test_user_admin_never_exposes_role_or_privilege_fields_as_editable(self):
        request = AuthSyncTests._admin_request(self.authorized_admin)
        form = self.user_admin.get_form(request, obj=self.staff_renter)

        self.assertTrue(self.user_admin.has_view_permission(request))
        self.assertTrue(self.user_admin.has_change_permission(request))
        self.assertFalse(self.user_admin.has_add_permission(request))
        self.assertFalse(self.user_admin.has_delete_permission(request))
        for field in ("role", "is_active", "is_staff", "is_superuser"):
            self.assertIn(field, self.user_admin.readonly_fields)
            self.assertNotIn(field, form.base_fields)

from django.contrib import admin
from django.contrib import messages
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone

from .models import OwnerApplication, User


def is_authorized_admin(user):
    return (
        user.is_active
        and user.is_staff
        and (user.is_superuser or user.role == User.Role.ADMIN)
    )


@admin.register(User)
class FarmRentUserAdmin(admin.ModelAdmin):
    list_display = ("email", "role", "is_staff", "is_superuser", "is_active")
    search_fields = ("email",)
    fields = (
        "email",
        "is_active",
        "role",
        "supabase_uid",
        "created_at",
        "is_staff",
        "is_superuser",
    )
    readonly_fields = (
        "is_active",
        "role",
        "supabase_uid",
        "created_at",
        "is_staff",
        "is_superuser",
    )

    def has_module_permission(self, request):
        return is_authorized_admin(request.user)

    def has_view_permission(self, request, obj=None):
        return is_authorized_admin(request.user)

    def has_change_permission(self, request, obj=None):
        return is_authorized_admin(request.user)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(OwnerApplication)
class OwnerApplicationAdmin(admin.ModelAdmin):
    list_display = ("user", "status", "created_at", "reviewed_at", "reviewed_by")
    list_filter = ("status", "created_at")
    search_fields = ("user__email",)
    readonly_fields = ("user", "status", "created_at", "reviewed_at", "reviewed_by")
    actions = ("approve_applications",)

    def has_module_permission(self, request):
        return is_authorized_admin(request.user)

    def has_view_permission(self, request, obj=None):
        return is_authorized_admin(request.user)

    def has_change_permission(self, request, obj=None):
        return is_authorized_admin(request.user)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    @admin.action(description="Approve selected owner applications")
    def approve_applications(self, request, queryset):
        if not is_authorized_admin(request.user):
            raise PermissionDenied

        applications = queryset.select_related("user").filter(
            status=OwnerApplication.Status.PENDING
        )
        approved_count = 0
        with transaction.atomic():
            for application in applications:
                application.user.role = User.Role.OWNER
                application.user.save(update_fields=["role"])
                application.status = OwnerApplication.Status.APPROVED
                application.reviewed_at = timezone.now()
                application.reviewed_by = request.user
                application.save(
                    update_fields=["status", "reviewed_at", "reviewed_by"]
                )
                approved_count += 1

        self.message_user(
            request,
            f"Approved {approved_count} owner application(s).",
            messages.SUCCESS,
        )

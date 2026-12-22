from django.db import migrations


def import_legacy_users(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    quote_name = connection.ops.quote_name
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_schema()")
        target_schema = quote_name(cursor.fetchone()[0])
        cursor.execute(
            """
            SELECT
                to_regclass('public.equipment') IS NOT NULL,
                to_regclass('public.rentals') IS NOT NULL,
                to_regclass('auth.users') IS NOT NULL
            """
        )
        if not all(cursor.fetchone()):
            return

        cursor.execute(
            """
            WITH referenced_users AS (
                SELECT owner_id AS id FROM public.equipment
                UNION
                SELECT renter_id AS id FROM public.rentals
            )
            SELECT
                COUNT(*),
                COUNT(auth_users.id),
                COUNT(*) FILTER (
                    WHERE auth_users.id IS NULL OR auth_users.email IS NULL
                )
            FROM referenced_users
            LEFT JOIN auth.users AS auth_users
                ON auth_users.id = referenced_users.id
            """
        )
        referenced_count, matched_count, invalid_count = cursor.fetchone()
        if invalid_count or referenced_count != matched_count:
            raise RuntimeError(
                "Could not safely import all existing equipment/rental users "
                "from Supabase Auth. No legacy records were changed."
            )

        cursor.execute(
            f"""
            INSERT INTO {target_schema}.accounts_user (
                id, password, last_login, is_superuser, supabase_uid, email,
                role, created_at, is_staff, is_active
            )
            SELECT
                auth_users.id,
                '!',
                NULL,
                FALSE,
                auth_users.id,
                auth_users.email,
                CASE WHEN EXISTS (
                    SELECT 1
                    FROM public.equipment
                    WHERE owner_id = auth_users.id
                ) THEN 'owner' ELSE 'renter' END,
                COALESCE(auth_users.created_at, NOW()),
                FALSE,
                TRUE
            FROM auth.users AS auth_users
            WHERE auth_users.id IN (
                SELECT owner_id FROM public.equipment
                UNION
                SELECT renter_id FROM public.rentals
            )
            ON CONFLICT (id) DO NOTHING
            """
        )


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(import_legacy_users, migrations.RunPython.noop),
    ]

from django.db import migrations


LEGACY_RENTAL_STATUSES = frozenset({"pending", "confirmed", "cancelled"})


def normalize_legacy_status(value):
    if not isinstance(value, str):
        raise RuntimeError(
            "Legacy rentals contain a missing status; refusing to import them."
        )

    normalized = value.strip().lower()
    if normalized not in LEGACY_RENTAL_STATUSES:
        raise RuntimeError(
            "Legacy rentals contain an unsupported status; refusing to import them."
        )
    return normalized


def import_legacy_rentals(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    quote_name = connection.ops.quote_name
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_schema()")
        target_schema_name = cursor.fetchone()[0]
        target_schema = quote_name(target_schema_name)
        cursor.execute("SELECT to_regclass('public.rentals')")
        if cursor.fetchone()[0] is None:
            return

        cursor.execute(
            """
            SELECT EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'rentals'
                  AND column_name = 'status'
            )
            """
        )
        if not cursor.fetchone()[0]:
            raise RuntimeError(
                "The legacy rentals table has no status column; "
                "refusing to import rentals without their original statuses."
            )

        cursor.execute("SELECT DISTINCT status::text FROM public.rentals")
        for (status_value,) in cursor.fetchall():
            normalize_legacy_status(status_value)

        cursor.execute(
            f"""
            INSERT INTO {target_schema}.rentals_rental (
                id, equipment_id, renter_id, start_date, end_date, status, created_at
            )
            SELECT
                id,
                equipment_id,
                renter_id,
                start_date,
                end_date,
                LOWER(BTRIM(status::text)),
                created_at
            FROM public.rentals
            ON CONFLICT (id) DO NOTHING
            """
        )
        cursor.execute(
            f"""
            SELECT setval(
                pg_get_serial_sequence(%s, 'id'),
                COALESCE((SELECT MAX(id) FROM {target_schema}.rentals_rental), 1),
                EXISTS(SELECT 1 FROM {target_schema}.rentals_rental)
            )
            """,
            [f"{target_schema_name}.rentals_rental"],
        )


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0002_import_legacy_supabase_users"),
        ("equipment", "0002_import_legacy_supabase_equipment"),
        ("rentals", "0001_initial"),
    ]

    operations = [
        # Imported rentals may be edited after migration, so deleting them on
        # reverse would risk destroying live data.
        migrations.RunPython(import_legacy_rentals, migrations.RunPython.noop),
    ]

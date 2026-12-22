from django.db import migrations


def import_legacy_equipment(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    quote_name = connection.ops.quote_name
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_schema()")
        target_schema_name = cursor.fetchone()[0]
        target_schema = quote_name(target_schema_name)
        cursor.execute("SELECT to_regclass('public.equipment')")
        if cursor.fetchone()[0] is None:
            return

        cursor.execute(
            f"""
            INSERT INTO {target_schema}.equipment_equipment (
                id, name, description, category, daily_rate, location,
                image_url, created_at, owner_id
            )
            SELECT
                id, name, '', '', daily_rate, '', '', created_at, owner_id
            FROM public.equipment
            ON CONFLICT (id) DO NOTHING
            """
        )
        cursor.execute(
            f"""
            SELECT setval(
                pg_get_serial_sequence(%s, 'id'),
                COALESCE((SELECT MAX(id) FROM {target_schema}.equipment_equipment), 1),
                EXISTS(SELECT 1 FROM {target_schema}.equipment_equipment)
            )
            """,
            [f"{target_schema_name}.equipment_equipment"],
        )


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0002_import_legacy_supabase_users"),
        ("equipment", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(import_legacy_equipment, migrations.RunPython.noop),
    ]

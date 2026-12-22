from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

from .settings import get_configured_secret_key


class SecretKeyConfigurationTests(SimpleTestCase):
    def test_missing_production_secret_fails_closed(self):
        with self.assertRaises(ImproperlyConfigured):
            get_configured_secret_key(None, debug=False)

    def test_missing_development_secret_uses_ephemeral_value(self):
        first = get_configured_secret_key(None, debug=True)
        second = get_configured_secret_key(None, debug=True)

        self.assertGreaterEqual(len(first), 50)
        self.assertNotEqual(first, second)

    def test_production_rejects_development_placeholders(self):
        for value in ("django-insecure-local-key", "change-me-" + "x" * 50):
            with self.subTest(value_length=len(value)):
                with self.assertRaises(ImproperlyConfigured):
                    get_configured_secret_key(value, debug=False)

    def test_production_accepts_long_configured_secret(self):
        value = "s" * 50

        self.assertEqual(get_configured_secret_key(value, debug=False), value)

"""Seed the demo user + 8 mock links:  python manage.py seed_demo"""

import os

from django.core.management.base import BaseCommand

from links.seed import DEFAULT_DEMO_PASSWORD, seed_demo_data


class Command(BaseCommand):
    help = "Seed demo user Pawan Kumar (pawanriko@gmail.com) and the 8 mock links."

    def handle(self, *args, **options):
        password = os.environ.get("DEMO_PASSWORD", DEFAULT_DEMO_PASSWORD)
        summary = seed_demo_data(password=password)
        self.stdout.write(self.style.SUCCESS(
            f"Seeded {summary['links']} links, "
            f"{summary['total_clicks']} total clicks for {summary['user']} "
            f"(password from DEMO_PASSWORD env, default '{DEFAULT_DEMO_PASSWORD}')."
        ))

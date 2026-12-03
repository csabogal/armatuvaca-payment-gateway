import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Crea o asegura un usuario de demostración para autenticación JWT.'

    def handle(self, *args, **options) -> None:
        user_model = get_user_model()
        username = os.environ.get('DEMO_USER_USERNAME', 'demo_armatuvaca')
        password = os.environ.get('DEMO_USER_PASSWORD', 'Armatuvaca2026!')
        email = os.environ.get('DEMO_USER_EMAIL', 'demo@armatuvaca.com')

        if not user_model.objects.filter(username=username).exists():
            user_model.objects.create_user(username=username, email=email, password=password)
            self.stdout.write(self.style.SUCCESS(f'Usuario demo creado: {username}'))
        else:
            self.stdout.write(f'Usuario demo ya existente: {username}')

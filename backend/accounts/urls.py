from django.urls import path
from .views import SyncAuthView
urlpatterns = [path('auth/sync/', SyncAuthView.as_view(), name='auth-sync')]

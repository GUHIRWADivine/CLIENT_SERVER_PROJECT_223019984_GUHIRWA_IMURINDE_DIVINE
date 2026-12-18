from rest_framework.routers import DefaultRouter
from django.urls import path, include
from .views import RentalViewSet, AvailabilityView, RevenueView
router = DefaultRouter()
router.register("rentals", RentalViewSet, basename="rental")
urlpatterns = [
    path("", include(router.urls)),
    path("equipment/<int:equipment_id>/availability/", AvailabilityView.as_view()),
    path("analytics/revenue/", RevenueView.as_view()),
]

import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AdminOnlyRoute, AnonymousOnlyRoute, ProtectedRoute } from "../auth/routeGuards";
import { AdminLayout } from "../components/AdminLayout";
import { AppShell } from "../components/AppShell";
import { RouteErrorPage } from "../components/RouteErrorPage";
import { RouteLoading } from "../components/RouteLoading";

function lazyRoute(loader: () => Promise<unknown>, exportName: string) {
  const Page = lazy(async () => {
    const pageModule = await loader() as Record<string, ComponentType>;
    return { default: pageModule[exportName] };
  });

  return (
    <Suspense fallback={<RouteLoading />}>
      <Page />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: lazyRoute(() => import("../pages/HomePage"), "HomePage") },
      { path: "search", element: lazyRoute(() => import("../pages/SearchPage"), "SearchPage") },
      { path: "hotels/:hotelID", element: lazyRoute(() => import("../pages/HotelDetailsPage"), "HotelDetailsPage") },
      { path: "payments/fake", element: lazyRoute(() => import("../pages/FakePaymentPage"), "FakePaymentPage") },
      {
        element: <AnonymousOnlyRoute />,
        children: [
          { path: "login", element: lazyRoute(() => import("../pages/LoginPage"), "LoginPage") },
          { path: "register", element: lazyRoute(() => import("../pages/RegisterPage"), "RegisterPage") },
          { path: "forgot-password", element: lazyRoute(() => import("../pages/ForgotPasswordPage"), "ForgotPasswordPage") },
          { path: "auth/callback", element: lazyRoute(() => import("../pages/OAuthCallbackPage"), "OAuthCallbackPage") },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "account", element: lazyRoute(() => import("../pages/AccountPage"), "AccountPage") },
          { path: "bookings/:bookingID", element: lazyRoute(() => import("../pages/BookingDetailsPage"), "BookingDetailsPage") },
          { path: "checkout", element: lazyRoute(() => import("../pages/CheckoutPage"), "CheckoutPage") },
          { path: "payments/return", element: lazyRoute(() => import("../pages/PaymentReturnPage"), "PaymentReturnPage") },
        ],
      },
      {
        element: <AdminOnlyRoute />,
        children: [{
          path: "admin",
          element: <AdminLayout />,
          children: [
            { index: true, element: lazyRoute(() => import("../pages/AdminBookingsPage"), "AdminBookingsPage") },
            { path: "bookings/:bookingID", element: lazyRoute(() => import("../pages/AdminBookingDetailsPage"), "AdminBookingDetailsPage") },
            { path: "payments", element: lazyRoute(() => import("../pages/AdminPaymentsPage"), "AdminPaymentsPage") },
            { path: "payments/:paymentID", element: lazyRoute(() => import("../pages/AdminPaymentDetailsPage"), "AdminPaymentDetailsPage") },
            { path: "email-outbox", element: lazyRoute(() => import("../pages/AdminEmailOutboxPage"), "AdminEmailOutboxPage") },
            { path: "hotels", element: lazyRoute(() => import("../pages/AdminHotelsPage"), "AdminHotelsPage") },
            { path: "hotels/new", element: lazyRoute(() => import("../pages/AdminHotelFormPage"), "AdminHotelFormPage") },
            { path: "hotels/:hotelID/edit", element: lazyRoute(() => import("../pages/AdminHotelFormPage"), "AdminHotelFormPage") },
            { path: "hotels/:hotelID/content", element: lazyRoute(() => import("../pages/AdminHotelContentPage"), "AdminHotelContentPage") },
            { path: "hotels/:hotelID/room-types", element: lazyRoute(() => import("../pages/AdminRoomTypesPage"), "AdminRoomTypesPage") },
            { path: "hotels/:hotelID/room-types/new", element: lazyRoute(() => import("../pages/AdminRoomTypeFormPage"), "AdminRoomTypeFormPage") },
            { path: "hotels/:hotelID/room-types/:roomTypeID/edit", element: lazyRoute(() => import("../pages/AdminRoomTypeFormPage"), "AdminRoomTypeFormPage") },
            { path: "hotels/:hotelID/room-types/:roomTypeID/inventory", element: lazyRoute(() => import("../pages/AdminInventoryPage"), "AdminInventoryPage") },
          ],
        }],
      },
      { path: "*", element: lazyRoute(() => import("../pages/NotFoundPage"), "NotFoundPage") },
    ],
  },
]);

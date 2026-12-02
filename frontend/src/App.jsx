import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { LoadingScreen } from './components/common/Spinner.jsx';
import { PublicLayout } from './layouts/PublicLayout.jsx';
import { AuthLayout } from './layouts/AuthLayout.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';
import { Welcome } from './pages/Welcome.jsx';

const Login = lazy(() => import('./pages/Login.jsx').then((module) => ({ default: module.Login })));
const Register = lazy(() => import('./pages/Register.jsx').then((module) => ({ default: module.Register })));
const Parkings = lazy(() => import('./pages/Parkings.jsx').then((module) => ({ default: module.Parkings })));
const MapPage = lazy(() => import('./pages/MapPage.jsx').then((module) => ({ default: module.MapPage })));
const ParkingDetails = lazy(() => import('./pages/ParkingDetails.jsx').then((module) => ({ default: module.ParkingDetails })));
const Booking = lazy(() => import('./pages/Booking.jsx').then((module) => ({ default: module.Booking })));
const Confirmation = lazy(() => import('./pages/Confirmation.jsx').then((module) => ({ default: module.Confirmation })));
const MyReservations = lazy(() => import('./pages/MyReservations.jsx').then((module) => ({ default: module.MyReservations })));
const Profile = lazy(() => import('./pages/Profile.jsx').then((module) => ({ default: module.Profile })));
const UserDashboard = lazy(() => import('./pages/UserDashboard.jsx').then((module) => ({ default: module.UserDashboard })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx').then((module) => ({ default: module.AdminDashboard })));
const AdminParkings = lazy(() => import('./pages/admin/AdminParkings.jsx').then((module) => ({ default: module.AdminParkings })));
const AdminSpots = lazy(() => import('./pages/admin/AdminSpots.jsx').then((module) => ({ default: module.AdminSpots })));
const AdminReservations = lazy(() => import('./pages/admin/AdminReservations.jsx').then((module) => ({ default: module.AdminReservations })));
const NotFound = lazy(() => import('./pages/NotFound.jsx').then((module) => ({ default: module.NotFound })));

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><LoadingScreen /></div>}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Welcome />} />
              </Route>

              <Route element={<AuthLayout />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
              </Route>

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/app" element={<UserDashboard />} />
                <Route path="/parkings" element={<Parkings />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/parkings/:id" element={<ParkingDetails />} />
                <Route path="/parkings/:id/book" element={<Booking />} />
                <Route path="/confirmation/:id" element={<Confirmation />} />
                <Route path="/reservations" element={<MyReservations />} />
                <Route path="/profile" element={<Profile />} />
              </Route>

              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="parkings" element={<AdminParkings />} />
                <Route path="spots" element={<AdminSpots />} />
                <Route path="reservations" element={<AdminReservations />} />
              </Route>

              <Route path="/dashboard" element={<Navigate to="/app" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

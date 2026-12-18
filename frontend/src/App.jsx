import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { LoadingScreen } from './components/common/Spinner.jsx';
import { PublicLayout } from './layouts/PublicLayout.jsx';
import { AuthLayout } from './layouts/AuthLayout.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';
import { Welcome } from './pages/Welcome.jsx';

const Login = lazy(() => import('./pages/Login.jsx').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Register.jsx').then((m) => ({ default: m.Register })));
const Parkings = lazy(() => import('./pages/Parkings.jsx').then((m) => ({ default: m.Parkings })));
const MapPage = lazy(() => import('./pages/MapPage.jsx').then((m) => ({ default: m.MapPage })));
const ParkingDetails = lazy(() => import('./pages/ParkingDetails.jsx').then((m) => ({ default: m.ParkingDetails })));
const ActivePass = lazy(() => import('./pages/ActivePass.jsx').then((m) => ({ default: m.ActivePass })));
const MyReservations = lazy(() => import('./pages/MyReservations.jsx').then((m) => ({ default: m.MyReservations })));
const Profile = lazy(() => import('./pages/Profile.jsx').then((m) => ({ default: m.Profile })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx').then((m) => ({ default: m.AdminDashboard })));
const AdminParkings = lazy(() => import('./pages/admin/AdminParkings.jsx').then((m) => ({ default: m.AdminParkings })));
const AdminSpots = lazy(() => import('./pages/admin/AdminSpots.jsx').then((m) => ({ default: m.AdminSpots })));
const AdminReservations = lazy(() => import('./pages/admin/AdminReservations.jsx').then((m) => ({ default: m.AdminReservations })));
const NotFound = lazy(() => import('./pages/NotFound.jsx').then((m) => ({ default: m.NotFound })));

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <Suspense
              fallback={
                <div className="flex min-h-screen items-center justify-center">
                  <LoadingScreen />
                </div>
              }
            >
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
                  <Route path="/app" element={<Parkings />} />
                  <Route path="/parkings" element={<Parkings />} />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/parkings/:id" element={<ParkingDetails />} />
                  <Route path="/active" element={<ActivePass />} />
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
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

import { Suspense, lazy } from "react"
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { ToastProvider } from "./context/ToastContext"
import { ConfirmProvider } from "./context/ConfirmContext"
import { ThemeProvider } from "./context/ThemeContext"
import MobileNavHost from "./components/MobileNavHost"
import SidebarHost from "./components/SidebarHost"
import ProtectedRoute from "./components/ProtectedRoute"
import RouteErrorBoundary from "./components/RouteErrorBoundary"
import LoginPage from "./pages/LoginPage"

// Route-level code splitting: pages that pull in heavy libraries (leaflet, three/react-globe.gl,
// html2canvas, jszip, charts, ...) are only fetched when the user actually navigates to them.
// This keeps the PWA's precached app shell small and the first load fast.
const HomePage = lazy(() => import("./pages/HomePage"))
const DiveForm = lazy(() => import("./pages/DiveFormPage"))
const DiveInfo = lazy(() => import("./pages/DiveInfo"))
const MapPage = lazy(() => import("./pages/MapPage"))
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"))
const PlannerPage = lazy(() => import("./pages/PlannerPage"))
const RegisterPage = lazy(() => import("./pages/RegisterPage"))
const ProfilePage = lazy(() => import("./pages/ProfilePage"))
const SettingsPage = lazy(() => import("./pages/SettingsPage"))
const CertificationPage = lazy(() => import("./pages/CertificationPage"))
const SightingsPage = lazy(() => import("./pages/SightingsPage"))
const EquipmentPage = lazy(() => import("./pages/EquipmentPage"))
const SharedDivePage = lazy(() => import("./pages/SharedDivePage"))
const ShareViewPage = lazy(() => import("./pages/ShareViewPage"))
const DiveSiteDatabase = lazy(() => import("./components/DiveSiteDatabase"))
const TripsPage = lazy(() => import("./pages/TripsPage"))
const TripDetailPage = lazy(() => import("./pages/TripDetailPage"))
const AdminPage = lazy(() => import("./pages/AdminPage"))

function RouteFallback() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh", color: "#94a3b8" }}>
      Loading...
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <SidebarHost />
            <RouteErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route path="/share/:token" element={<SharedDivePage />} />
                <Route path="/shared/dives/:token" element={<SharedDivePage />} />
                <Route path="/shared/:data" element={<ShareViewPage />} />

                <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
                <Route path="/new" element={<ProtectedRoute><DiveForm /></ProtectedRoute>} />
                <Route path="/edit/:id" element={<ProtectedRoute><DiveForm /></ProtectedRoute>} />
                <Route path="/dives/:id" element={<ProtectedRoute><DiveInfo /></ProtectedRoute>} />
                <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
                <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
                <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                <Route path="/certification" element={<ProtectedRoute><CertificationPage /></ProtectedRoute>} />
                <Route path="/sightings" element={<ProtectedRoute><SightingsPage /></ProtectedRoute>} />
                <Route path="/equipment" element={<ProtectedRoute><EquipmentPage /></ProtectedRoute>} />
                <Route path="/sites" element={<ProtectedRoute><DiveSiteDatabase /></ProtectedRoute>} />
                <Route path="/trips" element={<ProtectedRoute><TripsPage /></ProtectedRoute>} />
                <Route path="/trips/:id" element={<ProtectedRoute><TripDetailPage /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            </RouteErrorBoundary>
            <MobileNavHost />
          </BrowserRouter>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
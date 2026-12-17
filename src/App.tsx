import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppSettingsProvider } from './context/AppSettingsContext';
import { PortalLayout } from './components/layout/PortalLayout';
import { OverviewPage } from './pages/OverviewPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ScoringMethodologyPage } from './pages/ScoringMethodologyPage';
import { ProductsPage } from './pages/ProductsPage';
import { AboutEleFitPage } from './pages/AboutEleFitPage';
import { MyResultsPage } from './pages/MyResultsPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ParticipantDetailPage } from './pages/ParticipantDetailPage';
import { LoginPage } from './pages/LoginPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <AppSettingsProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Dedicated full-screen authentication page for all roles */}
          <Route path="/login" element={<LoginPage />} />

          {/* Main EleFit Challenge Portal */}
          <Route
            path="/*"
            element={
              <PortalLayout>
                <Routes>
                  <Route path="/" element={<OverviewPage />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/scoring" element={<ScoringMethodologyPage />} />
                  <Route path="/products" element={<ProductsPage />} />
                  <Route path="/about" element={<AboutEleFitPage />} />
                  <Route path="/my-results" element={<MyResultsPage />} />
                  <Route path="/feedback" element={<FeedbackPage />} />
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="/admin/participants/:publicId" element={<ParticipantDetailPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </PortalLayout>
            }
          />
        </Routes>
      </BrowserRouter>
    </AppSettingsProvider>
  );
}

export default App;

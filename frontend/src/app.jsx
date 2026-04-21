import { useEffect } from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { RequireAuth, RequireGuest } from "./components/RouteGuards";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Dashboard from "./pages/dashboard";
import ForgotPassword from "./pages/forgot-password";
import Login from "./pages/login";
import MainPage from "./pages/main-page";
import Register from "./pages/register";
import ResetPassword from "./pages/reset-password";
import UserProfile from "./pages/user-profile";

function AppContent() {
  const location = useLocation();
  const state = location.state;
  const backgroundLocation = state?.backgroundLocation;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <Routes location={backgroundLocation || location}>
        <Route path="/" element={<MainPage />} />
        <Route
          path="/login"
          element={
            <RequireGuest>
              <Login />
            </RequireGuest>
          }
        />
        <Route
          path="/register"
          element={
            <RequireGuest>
              <Register />
            </RequireGuest>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/profile/:userId"
          element={
            <RequireAuth>
              <UserProfile />
            </RequireAuth>
          }
        />
      </Routes>

      {backgroundLocation ? (
        <Routes>
          <Route
            path="/profile/:userId"
            element={
              <RequireAuth>
                <UserProfile isModal />
              </RequireAuth>
            }
          />
        </Routes>
      ) : null}
    </div>
  );
}

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
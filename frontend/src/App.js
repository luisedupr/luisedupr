import { useState, useEffect, createContext, useContext } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { useTranslation } from "react-i18next";
import "./i18n";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AuthCallback from "./pages/AuthCallback";
import Dashboard from "./pages/Dashboard";
import ChatPage from "./pages/ChatPage";
import ProjectsPage from "./pages/ProjectsPage";
import CodeEditorPage from "./pages/CodeEditorPage";
import ImageGeneratorPage from "./pages/ImageGeneratorPage";
import StudioPage from "./pages/StudioPage";
import TemplatesPage from "./pages/TemplatesPage";
import ExplorePage from "./pages/ExplorePage";
import PricingPage from "./pages/PricingPage";
import ProfilePage from "./pages/ProfilePage";
import SupportPage from "./pages/SupportPage";
import AdminPage from "./pages/AdminPage";
import { InstallPWA } from "./components/InstallPWA";
import "./App.css";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("robotica_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyToken = async () => {
      if (token) {
        try {
          const res = await fetch(`${API}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const userData = await res.json();
            setUser(userData);
          } else {
            localStorage.removeItem("robotica_token");
            setToken(null);
          }
        } catch (e) {
          console.error(e);
        }
      }
      setLoading(false);
    };
    verifyToken();
  }, [token]);

  const login = (newToken, userData) => {
    localStorage.setItem("robotica_token", newToken);
    setToken(newToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem("robotica_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Protected Route
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505]">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
        </div>
      </div>
    );
  }
  return user ? children : <Navigate to="/auth" replace />;
};

function AppContent() {
  const { user, token, login, logout } = useAuth();
  const { i18n } = useTranslation();

  return (
    <>
      <div className="noise-overlay"></div>
      <Toaster 
        position="top-right" 
        toastOptions={{
          style: {
            background: '#121217',
            color: '#e2e8f0',
            border: '1px solid #27272a',
          }
        }}
      />
      <BrowserRouter>
        <AppRouter login={login} user={user} />
      </BrowserRouter>
      <InstallPWA />
    </>
  );
}

// Separate router component to handle Google Auth callback
function AppRouter({ login, user }) {
  const location = useLocation();
  
  // Check URL fragment for session_id (Google Auth callback)
  // This must be checked BEFORE any protected routes to prevent redirect loops
  // The hash contains the session_id after Google auth redirect
  const hashParams = location.hash;
  if (hashParams && hashParams.includes('session_id=')) {
    // Always show AuthCallback when we have a session_id, regardless of user state
    return <AuthCallback login={login} />;
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage user={user} />} />
      <Route path="/auth" element={user ? <Navigate to="/dashboard" /> : <AuthPage login={login} />} />
      <Route path="/forgot-password" element={user ? <Navigate to="/dashboard" /> : <ForgotPasswordPage />} />
      <Route path="/reset-password" element={user ? <Navigate to="/dashboard" /> : <ResetPasswordPage />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/chat/:chatId?" 
        element={
          <ProtectedRoute>
            <ChatPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/projects" 
        element={
          <ProtectedRoute>
            <ProjectsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/editor/:projectId" 
        element={
          <ProtectedRoute>
            <CodeEditorPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/images" 
        element={
          <ProtectedRoute>
            <ImageGeneratorPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/studio" 
        element={
          <ProtectedRoute>
            <StudioPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/templates" 
        element={
          <ProtectedRoute>
            <TemplatesPage />
          </ProtectedRoute>
        } 
      />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/support" element={<SupportPage />} />
      <Route 
        path="/profile" 
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin" 
        element={
          <ProtectedRoute>
            <AdminPage />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;

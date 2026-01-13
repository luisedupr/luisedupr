import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import ChatPage from "./pages/ChatPage";
import ProjectsPage from "./pages/ProjectsPage";
import CodeEditorPage from "./pages/CodeEditorPage";
import "./App.css";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Auth Context
export const useAuth = () => {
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

  return { user, token, loading, login, logout };
};

// Protected Route
const ProtectedRoute = ({ children, user, loading }) => {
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

function App() {
  const { user, token, loading, login, logout } = useAuth();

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
        <Routes>
          <Route path="/" element={<LandingPage user={user} />} />
          <Route path="/auth" element={user ? <Navigate to="/dashboard" /> : <AuthPage login={login} />} />
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute user={user} loading={loading}>
                <Dashboard user={user} token={token} logout={logout} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/chat/:chatId?" 
            element={
              <ProtectedRoute user={user} loading={loading}>
                <ChatPage user={user} token={token} logout={logout} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/projects" 
            element={
              <ProtectedRoute user={user} loading={loading}>
                <ProjectsPage user={user} token={token} logout={logout} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/editor/:projectId" 
            element={
              <ProtectedRoute user={user} loading={loading}>
                <CodeEditorPage user={user} token={token} logout={logout} />
              </ProtectedRoute>
            } 
          />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;

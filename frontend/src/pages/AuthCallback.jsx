import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH

export default function AuthCallback({ login }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        // Extract session_id from URL hash
        const hash = location.hash || window.location.hash;
        console.log("AuthCallback - Full URL:", window.location.href);
        console.log("AuthCallback - Hash:", hash);
        
        const sessionIdMatch = hash.match(/session_id=([^&]+)/);
        
        if (!sessionIdMatch) {
          console.error("No session_id found in URL hash:", hash);
          navigate("/auth", { replace: true });
          return;
        }

        const sessionId = sessionIdMatch[1];
        console.log("AuthCallback - Session ID found:", sessionId.substring(0, 10) + "...");

        // Exchange session_id for user data
        const response = await fetch(`${API}/auth/google/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ session_id: sessionId })
        });

        console.log("AuthCallback - Response status:", response.status);

        if (!response.ok) {
          const errorData = await response.json();
          console.error("AuthCallback - Error response:", errorData);
          throw new Error(errorData.detail || "Authentication failed");
        }

        const data = await response.json();
        console.log("AuthCallback - Success, user:", data.user?.email);

        // Store token and login
        if (data.token && data.user) {
          login(data.token, data.user);
          
          // Clear the hash and navigate to dashboard
          window.history.replaceState(null, "", window.location.pathname);
          navigate("/dashboard", { replace: true, state: { user: data.user } });
        } else {
          throw new Error("Invalid response from server");
        }
      } catch (error) {
        console.error("Auth callback error:", error);
        navigate("/auth", { replace: true, state: { error: "Error al autenticar con Google: " + error.message } });
      }
    };

    processAuth();
  }, [location.hash, navigate, login]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
        <p className="text-gray-400">Autenticando con Google...</p>
      </div>
    </div>
  );
}

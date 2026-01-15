import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Cpu, Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { MFAVerify } from "../components/MFAVerify";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Google Icon SVG
const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

export default function AuthPage({ login }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [isLogin, setIsLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: ""
  });
  
  // MFA state
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaTempToken, setMfaTempToken] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint = isLogin ? "/auth/login" : "/auth/register";
      const body = isLogin 
        ? { email: form.email, password: form.password }
        : form;

      const res = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Authentication error");
      }

      // Check if MFA is required
      if (data.mfa_required) {
        setMfaRequired(true);
        setMfaTempToken(data.temp_token);
        return;
      }

      login(data.token, data.user);
      toast.success(isLogin ? t("auth.welcomeBack") : t("auth.accountCreated"));
      navigate("/dashboard");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setGoogleLoading(true);
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleMFASuccess = (token, user) => {
    login(token, user);
    toast.success(t("auth.welcomeBack"));
    navigate("/dashboard");
  };

  const handleMFABack = () => {
    setMfaRequired(false);
    setMfaTempToken("");
    setForm({ ...form, password: "" });
  };

  // Show MFA verification if required
  if (mfaRequired) {
    return (
      <div className="min-h-screen bg-[#050505] flex">
        <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
          <div className="absolute inset-0 hero-glow"></div>
          <div className="relative z-10 flex flex-col justify-center px-16">
            <Link to="/" className="flex items-center gap-3 mb-12">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
                <Cpu className="w-7 h-7 text-white" />
              </div>
              <span className="text-2xl font-bold text-white font-['Outfit']">Robotica-AI</span>
            </Link>
            
            <h1 className="text-4xl lg:text-5xl font-bold text-white font-['Outfit'] leading-tight mb-6">
              {t("mfa.brandTitle")}
              <span className="block text-purple-400">{t("mfa.brandHighlight")}</span>
            </h1>
            
            <p className="text-gray-400 text-lg max-w-md">
              {t("mfa.brandDescription")}
            </p>
          </div>
        </div>

        <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
          <MFAVerify 
            email={form.email}
            tempToken={mfaTempToken}
            onSuccess={handleMFASuccess}
            onBack={handleMFABack}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 hero-glow"></div>
        <div className="relative z-10 flex flex-col justify-center px-16">
          <Link to="/" className="flex items-center gap-3 mb-12">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-7 h-7 text-white" />
            </div>
            <span className="text-2xl font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>
          
          <h1 className="text-4xl lg:text-5xl font-bold text-white font-['Outfit'] leading-tight mb-6">
            {t("auth.brandTitle")}
            <span className="block text-purple-400">{t("auth.brandHighlight")}</span>
          </h1>
          
          <p className="text-gray-400 text-lg max-w-md">
            {t("auth.brandDescription")}
          </p>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full max-w-md"
        >
          <div className="flex items-center justify-between mb-8">
            <Link to="/" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
              <ArrowLeft className="w-4 h-4" />
              {t("auth.backToHome")}
            </Link>
            <LanguageSwitcher variant="compact" />
          </div>

          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white font-['Outfit']">Robotica-AI</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 font-['Outfit']">
            {isLogin ? t("auth.login") : t("auth.register")}
          </h2>
          <p className="text-gray-400 mb-6">
            {isLogin ? t("auth.loginSubtitle") : t("auth.registerSubtitle")}
          </p>

          {/* Google Login Button */}
          <Button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            className="w-full h-12 mb-6 bg-white hover:bg-gray-100 text-gray-800 font-medium rounded-lg flex items-center justify-center gap-3 transition-colors"
            data-testid="google-login-btn"
          >
            {googleLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <GoogleIcon />
                {t("auth.continueWithGoogle")}
              </>
            )}
          </Button>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#27272a]"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-[#050505] text-gray-500">{t("auth.orContinueWith")}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-gray-300">{t("auth.name")}</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder={t("auth.namePlaceholder")}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="bg-[#121217] border-[#27272a] text-white placeholder:text-gray-500 h-12 focus:border-purple-500 focus:ring-purple-500/20"
                  required={!isLogin}
                  data-testid="name-input"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-300">{t("auth.email")}</Label>
              <Input
                id="email"
                type="email"
                placeholder={t("auth.emailPlaceholder")}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="bg-[#121217] border-[#27272a] text-white placeholder:text-gray-500 h-12 focus:border-purple-500 focus:ring-purple-500/20"
                required
                data-testid="email-input"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-gray-300">{t("auth.password")}</Label>
                {isLogin && (
                  <Link 
                    to="/forgot-password" 
                    className="text-sm text-purple-400 hover:text-purple-300 transition-colors"
                    data-testid="forgot-password-link"
                  >
                    {t("auth.forgotPassword")}
                  </Link>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="bg-[#121217] border-[#27272a] text-white placeholder:text-gray-500 h-12 pr-12 focus:border-purple-500 focus:ring-purple-500/20"
                  required
                  data-testid="password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full btn-primary h-12 rounded-lg text-base"
              disabled={loading}
              data-testid="submit-btn"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                isLogin ? t("auth.submitLogin") : t("auth.submitRegister")
              )}
            </Button>
          </form>

          <p className="text-center text-gray-400 mt-8">
            {isLogin ? t("auth.noAccount") : t("auth.haveAccount")}{" "}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-purple-400 hover:text-purple-300 font-medium transition-colors"
              data-testid="toggle-auth-mode"
            >
              {isLogin ? t("auth.signUp") : t("auth.signIn")}
            </button>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

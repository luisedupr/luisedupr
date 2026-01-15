import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Cpu, ArrowLeft, Loader2, Mail, CheckCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${API}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || t("forgotPassword.error"));
      }

      setSent(true);
      toast.success(t("forgotPassword.emailSent"));
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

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
            {t("forgotPassword.brandTitle")}
            <span className="block text-purple-400">{t("forgotPassword.brandHighlight")}</span>
          </h1>
          
          <p className="text-gray-400 text-lg max-w-md">
            {t("forgotPassword.brandDescription")}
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
            <Link to="/auth" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
              <ArrowLeft className="w-4 h-4" />
              {t("forgotPassword.backToLogin")}
            </Link>
            <LanguageSwitcher variant="compact" />
          </div>

          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white font-['Outfit']">Robotica-AI</span>
          </div>

          {sent ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center"
            >
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4 font-['Outfit']">
                {t("forgotPassword.checkEmail")}
              </h2>
              <p className="text-gray-400 mb-8">
                {t("forgotPassword.emailSentDesc")}
              </p>
              <Link to="/auth">
                <Button className="btn-primary h-12 rounded-lg px-8" data-testid="back-to-login-btn">
                  {t("forgotPassword.backToLogin")}
                </Button>
              </Link>
            </motion.div>
          ) : (
            <>
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-purple-500/20 flex items-center justify-center lg:hidden">
                <Mail className="w-8 h-8 text-purple-500" />
              </div>
              
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 font-['Outfit']">
                {t("forgotPassword.title")}
              </h2>
              <p className="text-gray-400 mb-8">
                {t("forgotPassword.subtitle")}
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-gray-300">{t("auth.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("auth.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-[#121217] border-[#27272a] text-white placeholder:text-gray-500 h-12 focus:border-purple-500 focus:ring-purple-500/20"
                    required
                    data-testid="forgot-email-input"
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full btn-primary h-12 rounded-lg text-base"
                  disabled={loading}
                  data-testid="forgot-submit-btn"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    t("forgotPassword.sendLink")
                  )}
                </Button>
              </form>

              <p className="text-center text-gray-400 mt-8">
                {t("forgotPassword.rememberPassword")}{" "}
                <Link to="/auth" className="text-purple-400 hover:text-purple-300 font-medium transition-colors">
                  {t("auth.signIn")}
                </Link>
              </p>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}

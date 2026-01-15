import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Shield, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export function MFAVerify({ email, tempToken, onSuccess, onBack }) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    
    if (code.length !== 6 && code.length !== 8) {
      toast.error(t("mfa.invalidCode"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/mfa/login-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          code,
          temp_token: tempToken
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Invalid code");
      }

      if (data.backup_code_used) {
        toast.warning(t("mfa.backupCodeUsed", { remaining: data.remaining_backup_codes }));
      }

      onSuccess(data.token, data.user);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="w-full max-w-md"
    >
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("forgotPassword.backToLogin")}
      </button>

      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-purple-500/20 flex items-center justify-center">
        <Shield className="w-8 h-8 text-purple-500" />
      </div>
      
      <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 text-center font-['Outfit']">
        {t("mfa.loginTitle")}
      </h2>
      <p className="text-gray-400 mb-8 text-center">
        {t("mfa.loginDesc")}
      </p>

      <form onSubmit={handleVerify} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="code" className="text-gray-300">{t("mfa.enterCode")}</Label>
          <Input
            id="code"
            type="text"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8))}
            className="bg-[#121217] border-[#27272a] text-white text-center text-2xl tracking-widest placeholder:text-gray-500 h-14 focus:border-purple-500 focus:ring-purple-500/20"
            maxLength={8}
            autoFocus
            data-testid="mfa-login-code-input"
          />
          <p className="text-xs text-gray-500 text-center">
            {t("mfa.useBackupCode")}
          </p>
        </div>

        <Button 
          type="submit" 
          className="w-full btn-primary h-12 rounded-lg text-base"
          disabled={loading || (code.length !== 6 && code.length !== 8)}
          data-testid="mfa-login-verify-btn"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            t("mfa.verify")
          )}
        </Button>
      </form>
    </motion.div>
  );
}

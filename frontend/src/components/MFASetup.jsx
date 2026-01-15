import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Shield, ShieldCheck, ShieldX, Loader2, Copy, Check, AlertTriangle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export function MFASetup({ token, mfaEnabled, onMFAChange }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(1); // 1: QR, 2: Verify, 3: Backup codes
  const [loading, setLoading] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [backupCodes, setBackupCodes] = useState([]);
  const [copied, setCopied] = useState(false);
  
  // Disable MFA states
  const [disableCode, setDisableCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [showDisable, setShowDisable] = useState(false);

  const startSetup = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/mfa/setup`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.detail || "Error setting up MFA");
      }

      const data = await res.json();
      setQrCode(data.qr_code);
      setSecret(data.secret);
      setStep(1);
      setIsOpen(true);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyMFA = async () => {
    if (verifyCode.length !== 6) {
      toast.error(t("mfa.invalidCode"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/mfa/verify`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ code: verifyCode })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.detail || "Invalid code");
      }

      const data = await res.json();
      setBackupCodes(data.backup_codes);
      setStep(3);
      onMFAChange(true);
      toast.success(t("mfa.enabled"));
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const disableMFA = async () => {
    if (disableCode.length !== 6) {
      toast.error(t("mfa.invalidCode"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/mfa/disable`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ code: disableCode, password: disablePassword || null })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.detail || "Error disabling MFA");
      }

      onMFAChange(false);
      setShowDisable(false);
      setDisableCode("");
      setDisablePassword("");
      toast.success(t("mfa.disabled"));
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const copyBackupCodes = () => {
    navigator.clipboard.writeText(backupCodes.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(t("mfa.codesCopied"));
  };

  const closeDialog = () => {
    setIsOpen(false);
    setStep(1);
    setVerifyCode("");
    setQrCode("");
    setSecret("");
    setBackupCodes([]);
  };

  if (mfaEnabled) {
    return (
      <div className="bg-[#121217] border border-[#27272a] rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <h3 className="text-white font-medium">{t("mfa.title")}</h3>
              <p className="text-sm text-green-400">{t("mfa.statusEnabled")}</p>
            </div>
          </div>
          
          {!showDisable ? (
            <Button 
              variant="outline" 
              className="border-red-500/50 text-red-400 hover:bg-red-500/10"
              onClick={() => setShowDisable(true)}
              data-testid="mfa-disable-btn"
            >
              {t("mfa.disable")}
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="000000"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-24 bg-[#0a0a0a] border-[#27272a] text-white text-center"
                data-testid="mfa-disable-code-input"
              />
              <Button 
                variant="destructive"
                onClick={disableMFA}
                disabled={loading || disableCode.length !== 6}
                data-testid="mfa-confirm-disable-btn"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t("mfa.confirmDisable")}
              </Button>
              <Button 
                variant="ghost"
                onClick={() => { setShowDisable(false); setDisableCode(""); }}
              >
                {t("common.cancel")}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-[#121217] border border-[#27272a] rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-yellow-500" />
            </div>
            <div>
              <h3 className="text-white font-medium">{t("mfa.title")}</h3>
              <p className="text-sm text-gray-400">{t("mfa.statusDisabled")}</p>
            </div>
          </div>
          
          <Button 
            onClick={startSetup}
            disabled={loading}
            className="btn-primary"
            data-testid="mfa-setup-btn"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {t("mfa.enable")}
          </Button>
        </div>
      </div>

      <Dialog open={isOpen} onOpenChange={closeDialog}>
        <DialogContent className="bg-[#121217] border-[#27272a] text-white max-w-md">
          {step === 1 && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-purple-500" />
                  {t("mfa.setupTitle")}
                </DialogTitle>
                <DialogDescription className="text-gray-400">
                  {t("mfa.setupDesc")}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="flex justify-center">
                  {qrCode && (
                    <img 
                      src={qrCode} 
                      alt="MFA QR Code" 
                      className="w-48 h-48 rounded-lg"
                      data-testid="mfa-qr-code"
                    />
                  )}
                </div>
                
                <div className="text-center">
                  <p className="text-sm text-gray-400 mb-2">{t("mfa.manualEntry")}</p>
                  <code className="bg-[#0a0a0a] px-3 py-2 rounded text-purple-400 text-sm">
                    {secret}
                  </code>
                </div>
                
                <Button 
                  onClick={() => setStep(2)} 
                  className="w-full btn-primary"
                  data-testid="mfa-next-btn"
                >
                  {t("mfa.next")}
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <DialogHeader>
                <DialogTitle>{t("mfa.verifyTitle")}</DialogTitle>
                <DialogDescription className="text-gray-400">
                  {t("mfa.verifyDesc")}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-gray-300">{t("mfa.enterCode")}</Label>
                  <Input
                    type="text"
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="bg-[#0a0a0a] border-[#27272a] text-white text-center text-2xl tracking-widest"
                    maxLength={6}
                    data-testid="mfa-verify-code-input"
                  />
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setStep(1)}
                    className="flex-1 border-[#27272a] text-gray-300"
                  >
                    {t("common.back")}
                  </Button>
                  <Button 
                    onClick={verifyMFA}
                    disabled={loading || verifyCode.length !== 6}
                    className="flex-1 btn-primary"
                    data-testid="mfa-verify-btn"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t("mfa.verify")}
                  </Button>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-green-500">
                  <ShieldCheck className="w-5 h-5" />
                  {t("mfa.successTitle")}
                </DialogTitle>
                <DialogDescription className="text-gray-400">
                  {t("mfa.backupCodesDesc")}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-yellow-200">{t("mfa.backupWarning")}</p>
                </div>
                
                <div className="bg-[#0a0a0a] rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-2">
                    {backupCodes.map((code, i) => (
                      <code key={i} className="text-purple-400 font-mono text-sm">
                        {code}
                      </code>
                    ))}
                  </div>
                </div>
                
                <Button 
                  variant="outline" 
                  onClick={copyBackupCodes}
                  className="w-full border-[#27272a] text-gray-300"
                  data-testid="mfa-copy-codes-btn"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? t("mfa.copied") : t("mfa.copyAll")}
                </Button>
                
                <Button 
                  onClick={closeDialog}
                  className="w-full btn-primary"
                  data-testid="mfa-done-btn"
                >
                  {t("mfa.done")}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

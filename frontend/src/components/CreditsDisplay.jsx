import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Coins, TrendingUp, AlertTriangle } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "../App";
import { motion, AnimatePresence } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export function CreditsDisplay({ variant = "full" }) {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [credits, setCredits] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetchCredits();
      // Refresh every 60 seconds
      const interval = setInterval(fetchCredits, 60000);
      return () => clearInterval(interval);
    }
  }, [token]);

  const fetchCredits = async () => {
    try {
      const res = await fetch(`${API}/credits`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCredits(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!token || loading) return null;

  const remaining = credits?.credits_remaining || 0;
  const total = credits?.credits || 50;
  const percentage = Math.round((remaining / total) * 100);
  const isLow = percentage < 20;

  if (variant === "compact") {
    return (
      <Link to="/pricing" className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1e1e24] hover:bg-[#27272a] transition-colors">
        <Coins className={`w-4 h-4 ${isLow ? "text-red-400" : "text-yellow-400"}`} />
        <span className={`text-sm font-medium ${isLow ? "text-red-400" : "text-white"}`}>
          {remaining}
        </span>
      </Link>
    );
  }

  return (
    <div className="glass rounded-xl p-4 border border-[#27272a]" data-testid="credits-display">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg ${isLow ? "bg-red-500/20" : "bg-yellow-500/20"} flex items-center justify-center`}>
            <Coins className={`w-4 h-4 ${isLow ? "text-red-400" : "text-yellow-400"}`} />
          </div>
          <div>
            <p className="text-sm text-gray-400">{t("credits.title")}</p>
            <p className={`text-lg font-bold ${isLow ? "text-red-400" : "text-white"}`}>
              {remaining} <span className="text-gray-500 text-sm font-normal">/ {total}</span>
            </p>
          </div>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-xs ${
          isLow ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"
        }`}>
          {credits?.plan_name || "Free"}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-[#27272a] rounded-full overflow-hidden mb-3">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.5 }}
          className={`h-full rounded-full ${
            isLow 
              ? "bg-gradient-to-r from-red-500 to-red-600" 
              : "bg-gradient-to-r from-yellow-500 to-amber-500"
          }`}
        />
      </div>

      {isLow && (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 p-2 rounded-lg bg-red-500/10 border border-red-500/20 mb-3"
          >
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="text-xs text-red-400">{t("credits.lowCredits")}</span>
          </motion.div>
        </AnimatePresence>
      )}

      <Link to="/pricing">
        <Button size="sm" className="w-full btn-primary">
          <TrendingUp className="w-4 h-4 mr-2" />
          {t("credits.getMore")}
        </Button>
      </Link>
    </div>
  );
}

export function CreditsCost({ action }) {
  const { t } = useTranslation();
  
  const costs = {
    chat_message: { cost: 1, label: t("credits.actions.message") },
    image_generation: { cost: 5, label: t("credits.actions.image") },
    video_generation: { cost: 50, label: t("credits.actions.video") },
    audio_generation: { cost: 3, label: t("credits.actions.audio") },
    "3d_generation": { cost: 25, label: t("credits.actions.model3d") },
    code_generation: { cost: 2, label: t("credits.actions.code") }
  };

  const info = costs[action];
  if (!info) return null;

  return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-400">
      <Coins className="w-3 h-3 text-yellow-500" />
      {info.cost} {t("credits.creditsPerAction")}/{info.label}
    </span>
  );
}

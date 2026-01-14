import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Check, Sparkles, Zap, Crown, ArrowLeft, 
  CreditCard, Loader2, CheckCircle, XCircle, Coins, Wallet
} from "lucide-react";
import { Button } from "../components/ui/button";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAYPAL_CLIENT_ID = process.env.REACT_APP_PAYPAL_CLIENT_ID;

const planIcons = {
  free: Sparkles,
  standard: Zap,
  premium: Crown
};

const planColors = {
  free: "from-gray-500 to-gray-600",
  standard: "from-purple-500 to-pink-500",
  premium: "from-amber-500 to-orange-500"
};

export default function PricingPage() {
  const { t } = useTranslation();
  const { user, token } = useAuth();
  const [searchParams] = useSearchParams();
  
  const [plans, setPlans] = useState({});
  const [creditPackages, setCreditPackages] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState(null);
  const [processingPackage, setProcessingPackage] = useState(null);
  const [currentSubscription, setCurrentSubscription] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [activeTab, setActiveTab] = useState("plans"); // plans or credits
  const [paymentMethod, setPaymentMethod] = useState("stripe"); // stripe, paypal, crypto
  const [showPayPalFor, setShowPayPalFor] = useState(null); // plan or package ID
  const [cryptoInfo, setCryptoInfo] = useState(null);

  useEffect(() => {
    fetchPlans();
    fetchCryptoInfo();
    if (token) {
      fetchSubscription();
    }
  }, [token]);

  // Check for payment session return
  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const creditsSessionId = searchParams.get("credits_session_id");
    const paypalPaymentId = searchParams.get("paymentId");
    const paypalPayerId = searchParams.get("PayerID");
    
    if (sessionId && token) {
      pollPaymentStatus(sessionId);
    }
    if (creditsSessionId && token) {
      pollCreditsStatus(creditsSessionId);
    }
    if (paypalPaymentId && paypalPayerId && token) {
      executePayPalPayment(paypalPaymentId, paypalPayerId);
    }
  }, [searchParams, token]);

  const fetchCryptoInfo = async () => {
    try {
      const res = await fetch(`${API}/payments/crypto-info`);
      if (res.ok) {
        const data = await res.json();
        setCryptoInfo(data);
      }
    } catch (e) {
      console.error("Error fetching crypto info:", e);
    }
  };

  const executePayPalPayment = async (paymentId, payerId) => {
    setCheckingPayment(true);
    try {
      const res = await fetch(`${API}/paypal/execute?payment_id=${paymentId}&payer_id=${payerId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        setPaymentStatus({ type: "success", message: data.message });
        fetchSubscription();
        window.history.replaceState({}, document.title, "/pricing");
      } else {
        const error = await res.json();
        setPaymentStatus({ type: "error", message: error.detail || "Error al procesar pago" });
      }
    } catch (e) {
      setPaymentStatus({ type: "error", message: "Error al ejecutar pago de PayPal" });
    } finally {
      setCheckingPayment(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const res = await fetch(`${API}/pricing`);
      if (res.ok) {
        const data = await res.json();
        setPlans(data.plans);
        setCreditPackages(data.credit_packages || {});
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscription = async () => {
    try {
      const res = await fetch(`${API}/subscription`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentSubscription(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const pollPaymentStatus = async (sessionId, attempts = 0) => {
    const maxAttempts = 10;
    const pollInterval = 2000;

    if (attempts >= maxAttempts) {
      setPaymentStatus({ type: "error", message: t("pricing.timeoutError") });
      setCheckingPayment(false);
      return;
    }

    setCheckingPayment(true);

    try {
      const res = await fetch(`${API}/checkout/status/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error(t("pricing.paymentError"));

      const data = await res.json();

      if (data.payment_status === "paid") {
        setPaymentStatus({ 
          type: "success", 
          message: t("pricing.paymentSuccess").replace("{plan}", data.plan_name)
        });
        setCheckingPayment(false);
        fetchSubscription();
        // Clear URL params
        window.history.replaceState({}, document.title, "/pricing");
        return;
      } else if (data.status === "expired") {
        setPaymentStatus({ type: "error", message: t("pricing.sessionExpired") });
        setCheckingPayment(false);
        return;
      }

      // Continue polling
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    } catch (error) {
      console.error(error);
      setPaymentStatus({ type: "error", message: t("pricing.paymentError") });
      setCheckingPayment(false);
    }
  };

  const pollCreditsStatus = async (sessionId, attempts = 0) => {
    const maxAttempts = 10;
    const pollInterval = 2000;

    if (attempts >= maxAttempts) {
      setPaymentStatus({ type: "error", message: t("pricing.timeoutError") });
      setCheckingPayment(false);
      return;
    }

    setCheckingPayment(true);

    try {
      const res = await fetch(`${API}/checkout/credits/status/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error(t("pricing.paymentError"));

      const data = await res.json();

      if (data.payment_status === "paid") {
        setPaymentStatus({ 
          type: "success", 
          message: t("pricing.creditsAdded").replace("{credits}", data.credits_added)
        });
        setCheckingPayment(false);
        fetchSubscription();
        window.history.replaceState({}, document.title, "/pricing");
        return;
      }

      setTimeout(() => pollCreditsStatus(sessionId, attempts + 1), pollInterval);
    } catch (error) {
      console.error(error);
      setPaymentStatus({ type: "error", message: t("pricing.paymentError") });
      setCheckingPayment(false);
    }
  };

  const handleSubscribe = async (planId) => {
    if (!token) {
      toast.error(t("pricing.loginRequired"));
      return;
    }

    if (planId === "free") {
      toast.info(t("pricing.alreadyFree"));
      return;
    }

    setProcessingPlan(planId);

    try {
      if (paymentMethod === "paypal") {
        // PayPal flow
        const res = await fetch(`${API}/paypal/create-order`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            plan_id: planId,
            return_url: `${window.location.origin}/pricing`,
            cancel_url: `${window.location.origin}/pricing`
          })
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.detail || "Error al crear orden de PayPal");
        }

        const data = await res.json();
        window.location.href = data.approval_url;
      } else {
        // Stripe flow
        const res = await fetch(`${API}/checkout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            plan_id: planId,
            origin_url: window.location.origin
          })
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.detail || "Error al crear sesión de pago");
        }

        const data = await res.json();
        window.location.href = data.url;
      }
    } catch (e) {
      toast.error(e.message);
      setProcessingPlan(null);
    }
  };

  const handleBuyCredits = async (packageId) => {
    if (!token) {
      toast.error(t("pricing.loginRequired"));
      return;
    }

    setProcessingPackage(packageId);

    try {
      if (paymentMethod === "paypal") {
        // PayPal flow
        const res = await fetch(`${API}/paypal/create-order`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            package_id: packageId,
            return_url: `${window.location.origin}/pricing`,
            cancel_url: `${window.location.origin}/pricing`
          })
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.detail || "Error al crear orden de PayPal");
        }

        const data = await res.json();
        window.location.href = data.approval_url;
      } else {
        // Stripe flow
        const res = await fetch(`${API}/checkout/credits`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            package_id: packageId,
            origin_url: window.location.origin
          })
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.detail || "Error al crear sesión de pago");
        }

        const data = await res.json();
        window.location.href = data.url;
      }
    } catch (e) {
      toast.error(e.message);
      setProcessingPackage(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="pricing-page">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass border-b border-[#27272a]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-lg font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>

          <div className="flex items-center gap-3">
            <LanguageSwitcher variant="compact" />
            {user ? (
              <Link to="/dashboard">
                <Button variant="outline" className="border-[#27272a] text-white hover:bg-[#1e1e24]">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Dashboard
                </Button>
              </Link>
            ) : (
              <Link to="/auth">
                <Button className="btn-primary">Get Started</Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-24 pb-16 px-6">
        <div className="max-w-6xl mx-auto">
          {/* Payment Status Alert */}
          {(paymentStatus || checkingPayment) && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mb-8 p-4 rounded-xl flex items-center gap-3 ${
                checkingPayment 
                  ? "bg-blue-500/20 border border-blue-500/30" 
                  : paymentStatus?.type === "success" 
                    ? "bg-green-500/20 border border-green-500/30"
                    : "bg-red-500/20 border border-red-500/30"
              }`}
            >
              {checkingPayment ? (
                <>
                  <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                  <span className="text-blue-400">{t("pricing.verifyingPayment")}</span>
                </>
              ) : paymentStatus?.type === "success" ? (
                <>
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <span className="text-green-400">{paymentStatus.message}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-red-400" />
                  <span className="text-red-400">{paymentStatus?.message}</span>
                </>
              )}
            </motion.div>
          )}

          {/* Hero */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 font-['Outfit']">
              {t("pricing.title")}
            </h1>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-4">
              {t("pricing.subtitle")}
            </p>
            {/* Payment methods badge */}
            <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-[#1e1e24] border border-[#27272a]">
              <span className="text-gray-400 text-sm">{t("pricing.paymentMethods")}:</span>
              <button
                onClick={() => setPaymentMethod("stripe")}
                className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                  paymentMethod === "stripe" ? "bg-blue-500/20 text-blue-400" : "text-gray-300 hover:text-white"
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span className="text-sm">{t("pricing.card")}</span>
              </button>
              <button
                onClick={() => setPaymentMethod("paypal")}
                className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                  paymentMethod === "paypal" ? "bg-blue-500/20 text-blue-400" : "text-gray-300 hover:text-white"
                }`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106z"/>
                </svg>
                <span className="text-sm">PayPal</span>
              </button>
              <button
                onClick={() => setPaymentMethod("crypto")}
                className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all ${
                  paymentMethod === "crypto" ? "bg-green-500/20 text-green-400" : "text-gray-300 hover:text-white"
                }`}
              >
                <Coins className="w-4 h-4" />
                <span className="text-sm">{t("pricing.crypto")}</span>
              </button>
            </div>

            {/* Show crypto wallet info if crypto selected */}
            {paymentMethod === "crypto" && cryptoInfo && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-xl bg-green-500/10 border border-green-500/30 max-w-md mx-auto"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Wallet className="w-5 h-5 text-green-400" />
                  <span className="text-green-400 font-semibold">USDC Wallet ({cryptoInfo.network})</span>
                </div>
                <code className="block text-xs text-gray-300 bg-black/30 p-2 rounded break-all">
                  {cryptoInfo.wallet_address}
                </code>
                <p className="text-xs text-gray-400 mt-2">
                  Send USDC to this address. Include your email in memo.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 text-green-400 border-green-500/30"
                  onClick={() => {
                    navigator.clipboard.writeText(cryptoInfo.wallet_address);
                    toast.success("Wallet address copied!");
                  }}
                >
                  Copy Address
                </Button>
              </motion.div>
            )}
          </motion.div>

          {/* Current Plan Badge */}
          {currentSubscription && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center mb-8"
            >
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/20 text-purple-400 text-sm">
                <Crown className="w-4 h-4" />
                {t("pricing.yourCurrentPlan")}: <strong>{currentSubscription.plan_name}</strong>
                {currentSubscription.credits && (
                  <span className="text-gray-400">
                    ({currentSubscription.credits - currentSubscription.credits_used} {t("pricing.creditsRemaining")})
                  </span>
                )}
              </span>
            </motion.div>
          )}

          {/* Tabs: Plans vs Credits */}
          <div className="flex justify-center mb-8">
            <div className="inline-flex bg-[#1e1e24] rounded-xl p-1">
              <button
                onClick={() => setActiveTab("plans")}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === "plans" 
                    ? "bg-purple-500 text-white" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {t("pricing.monthlyPlans")}
              </button>
              <button
                onClick={() => setActiveTab("credits")}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === "credits" 
                    ? "bg-purple-500 text-white" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {t("pricing.buyCredits")}
              </button>
            </div>
          </div>

          {/* Pricing Cards - Plans */}
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
          ) : activeTab === "plans" ? (
            <div className="grid md:grid-cols-3 gap-8">
              {Object.entries(plans).map(([planId, plan], index) => {
                const Icon = planIcons[planId] || Sparkles;
                const isCurrentPlan = currentSubscription?.plan_id === planId;
                const isPopular = planId === "standard";
                
                return (
                  <motion.div
                    key={planId}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`relative glass rounded-2xl p-8 border ${
                      isPopular 
                        ? "border-purple-500/50 shadow-lg shadow-purple-500/20" 
                        : "border-[#27272a]"
                    } ${isCurrentPlan ? "ring-2 ring-green-500/50" : ""}`}
                    data-testid={`plan-card-${planId}`}
                  >
                    {isPopular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="px-4 py-1 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs font-semibold">
                          {t("pricing.mostPopular")}
                        </span>
                      </div>
                    )}

                    {isCurrentPlan && (
                      <div className="absolute -top-3 right-4">
                        <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-semibold">
                          {t("pricing.currentPlan")}
                        </span>
                      </div>
                    )}

                    {/* Plan Header */}
                    <div className="text-center mb-6">
                      <div className={`w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br ${planColors[planId]} flex items-center justify-center mb-4`}>
                        <Icon className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>
                      <div className="flex items-baseline justify-center gap-1">
                        <span className="text-4xl font-bold text-white">
                          ${plan.price}
                        </span>
                        {plan.price > 0 && (
                          <span className="text-gray-400">{t("pricing.month")}</span>
                        )}
                      </div>
                      <p className="text-purple-400 mt-2">
                        {plan.credits.toLocaleString()} {t("pricing.creditsMonth")}
                      </p>
                    </div>

                    {/* Features */}
                    <ul className="space-y-3 mb-8">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <Check className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                          <span className="text-gray-300 text-sm">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA Button */}
                    <Button
                      onClick={() => handleSubscribe(planId)}
                      disabled={processingPlan === planId || isCurrentPlan}
                      className={`w-full h-12 ${
                        isPopular 
                          ? "btn-primary" 
                          : planId === "enterprise"
                            ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
                            : "bg-[#1e1e24] hover:bg-[#27272a] text-white border border-[#27272a]"
                      }`}
                      data-testid={`subscribe-${planId}`}
                    >
                      {processingPlan === planId ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : isCurrentPlan ? (
                        t("pricing.currentPlan")
                      ) : plan.price === 0 ? (
                        t("pricing.startFree")
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4 mr-2" />
                          {t("pricing.subscribe")}
                        </>
                      )}
                    </Button>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            /* Credit Packages */
            <div>
              <div className="text-center mb-8">
                <h3 className="text-xl font-bold text-white mb-2">{t("pricing.buyExtraCredits")}</h3>
                <p className="text-gray-400">{t("pricing.extraCreditsDesc")}</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 max-w-4xl mx-auto">
                {Object.entries(creditPackages).map(([packageId, pkg], index) => (
                  <motion.div
                    key={packageId}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="glass rounded-xl p-6 border border-[#27272a] hover:border-purple-500/50 transition-all text-center"
                  >
                    <div className="w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-yellow-500 to-amber-500 flex items-center justify-center mb-3">
                      <Coins className="w-6 h-6 text-white" />
                    </div>
                    <p className="text-2xl font-bold text-white mb-1">{pkg.credits}</p>
                    <p className="text-gray-400 text-sm mb-4">{t("pricing.credits")}</p>
                    <p className="text-xl font-bold text-purple-400 mb-4">${pkg.price}</p>
                    <Button
                      onClick={() => handleBuyCredits(packageId)}
                      disabled={processingPackage === packageId}
                      className="w-full btn-primary"
                    >
                      {processingPackage === packageId ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        t("pricing.buy")
                      )}
                    </Button>
                  </motion.div>
                ))}
              </div>
              
              {/* Benefits */}
              <div className="mt-8 grid md:grid-cols-3 gap-4 max-w-3xl mx-auto">
                <div className="flex items-center gap-3 p-4 glass rounded-xl border border-[#27272a]">
                  <Check className="w-5 h-5 text-green-400" />
                  <span className="text-gray-300 text-sm">{t("pricing.neverExpire")}</span>
                </div>
                <div className="flex items-center gap-3 p-4 glass rounded-xl border border-[#27272a]">
                  <Check className="w-5 h-5 text-green-400" />
                  <span className="text-gray-300 text-sm">{t("pricing.addToPlan")}</span>
                </div>
                <div className="flex items-center gap-3 p-4 glass rounded-xl border border-[#27272a]">
                  <Check className="w-5 h-5 text-green-400" />
                  <span className="text-gray-300 text-sm">{t("pricing.oneTimePayment")}</span>
                </div>
              </div>
            </div>
          )}

          {/* FAQ Section */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-20"
          >
            <h2 className="text-2xl font-bold text-white text-center mb-8">{t("pricing.faqTitle")}</h2>
            <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {[
                {
                  q: t("pricing.faq.q1"),
                  a: t("pricing.faq.a1")
                },
                {
                  q: t("pricing.faq.q2"),
                  a: t("pricing.faq.a2")
                },
                {
                  q: t("pricing.faq.q3"),
                  a: t("pricing.faq.a3")
                },
                {
                  q: t("pricing.faq.q4"),
                  a: t("pricing.faq.a4")
                }
              ].map((faq, i) => (
                <div key={i} className="glass rounded-xl p-6 border border-[#27272a]">
                  <h4 className="text-white font-semibold mb-2">{faq.q}</h4>
                  <p className="text-gray-400 text-sm">{faq.a}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

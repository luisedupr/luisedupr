import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, User, Mail, Calendar, Copy, Check, Gift, TrendingUp,
  ArrowLeft, LogOut, CreditCard, Settings, BarChart3, Heart,
  Edit2, Save, X, Shield
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NotificationBell } from "../components/NotificationBell";
import { CreditsDisplay } from "../components/CreditsDisplay";
import { MFASetup } from "../components/MFASetup";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", bio: "" });
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");
  const [usageStats, setUsageStats] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [referrals, setReferrals] = useState(null);
  const [payments, setPayments] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [token]);

  useEffect(() => {
    if (activeTab === "usage") fetchUsageStats();
    if (activeTab === "favorites") fetchFavorites();
    if (activeTab === "referrals") fetchReferrals();
    if (activeTab === "payments") fetchPayments();
  }, [activeTab]);

  const fetchProfile = async () => {
    try {
      const res = await fetch(`${API}/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setEditForm({ name: data.name, bio: data.bio || "" });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsageStats = async () => {
    try {
      const res = await fetch(`${API}/usage/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setUsageStats(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchFavorites = async () => {
    try {
      const res = await fetch(`${API}/favorites`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFavorites(data.favorites);
      }
    } catch (e) { console.error(e); }
  };

  const fetchReferrals = async () => {
    try {
      const res = await fetch(`${API}/referrals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setReferrals(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchPayments = async () => {
    try {
      const res = await fetch(`${API}/payments/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPayments(data.transactions);
      }
    } catch (e) { console.error(e); }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/profile?name=${encodeURIComponent(editForm.name)}&bio=${encodeURIComponent(editForm.bio)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success(t("profile.profileUpdated"));
        setEditing(false);
        fetchProfile();
      }
    } catch (e) {
      toast.error(t("profile.errorSaving"));
    } finally {
      setSaving(false);
    }
  };

  const copyReferralLink = () => {
    navigator.clipboard.writeText(referrals?.referral_link || "");
    setCopied(true);
    toast.success(t("profile.linkCopied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const tabs = [
    { id: "profile", label: t("profile.tabs.profile"), icon: User },
    { id: "usage", label: t("profile.tabs.usage"), icon: BarChart3 },
    { id: "favorites", label: t("profile.tabs.favorites"), icon: Heart },
    { id: "referrals", label: t("profile.tabs.referrals"), icon: Gift },
    { id: "payments", label: t("profile.tabs.payments"), icon: CreditCard }
  ];

  const formatDate = (dateStr) => {
    const locale = t("common.locale") || "en-US";
    return new Date(dateStr).toLocaleDateString(locale, {
      year: "numeric", month: "short", day: "numeric"
    });
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="profile-page">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 glass border-r border-[#27272a] flex flex-col z-40">
        <div className="p-6 border-b border-[#27272a]">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-lg font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link to="/dashboard">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <ArrowLeft className="w-5 h-5" />
              {t("common.dashboard")}
            </Button>
          </Link>

          <div className="pt-4 border-t border-[#27272a] mt-4">
            {tabs.map(tab => (
              <Button
                key={tab.id}
                variant="ghost"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full justify-start gap-3 h-10 mb-1 ${
                  activeTab === tab.id 
                    ? "bg-purple-500/20 text-purple-400" 
                    : "text-gray-400 hover:text-white hover:bg-[#1e1e24]"
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </Button>
            ))}
          </div>
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <CreditsDisplay />
          <div className="flex items-center gap-2 mt-4">
            <LanguageSwitcher variant="compact" />
            <NotificationBell />
          </div>
          <Button variant="ghost" onClick={logout} className="w-full justify-start gap-3 h-10 mt-4 text-gray-400 hover:text-red-400 hover:bg-red-500/10">
            <LogOut className="w-4 h-4" />
            {t("profile.logout")}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8 min-h-screen">
        <div className="max-w-4xl mx-auto">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
              </div>
            </div>
          ) : (
            <>
              {/* Profile Tab */}
              {activeTab === "profile" && profile && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div className="glass rounded-2xl p-8 border border-[#27272a] mb-6">
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex items-center gap-4">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-3xl font-bold text-white">
                          {profile.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          {editing ? (
                            <Input
                              value={editForm.name}
                              onChange={(e) => setEditForm({...editForm, name: e.target.value})}
                              className="bg-[#1e1e24] border-[#27272a] text-white text-xl font-bold mb-2"
                            />
                          ) : (
                            <h1 className="text-2xl font-bold text-white">{profile.name}</h1>
                          )}
                          <p className="text-gray-400 flex items-center gap-2">
                            <Mail className="w-4 h-4" />
                            {profile.email}
                          </p>
                        </div>
                      </div>
                      {editing ? (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveProfile} disabled={saving} className="btn-primary">
                            <Save className="w-4 h-4 mr-1" />
                            {saving ? "..." : t("profile.saveProfile")}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="border-[#27272a] text-gray-300">
                          <Edit2 className="w-4 h-4 mr-1" />
                          {t("profile.editProfile")}
                        </Button>
                      )}
                    </div>

                    {editing ? (
                      <Textarea
                        value={editForm.bio}
                        onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
                        placeholder={t("profile.bioPlaceholder") || "Write something about yourself..."}
                        className="bg-[#1e1e24] border-[#27272a] text-white"
                      />
                    ) : (
                      <p className="text-gray-400">{profile.bio || t("profile.noBio")}</p>
                    )}

                    <div className="flex items-center gap-6 mt-6 pt-6 border-t border-[#27272a]">
                      <div>
                        <p className="text-gray-500 text-sm">{t("profile.memberSince")}</p>
                        <p className="text-white flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-purple-400" />
                          {formatDate(profile.created_at)}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-sm">{t("profile.plan")}</p>
                        <p className="text-white font-semibold">{profile.subscription?.plan_name || "Free"}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-sm">{t("profile.referralsCount")}</p>
                        <p className="text-white font-semibold">{profile.referrals_count || 0}</p>
                      </div>
                    </div>
                  </div>

                  {/* Security Section - MFA */}
                  <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-purple-400" />
                    {t("profile.security")}
                  </h2>
                  <MFASetup 
                    token={token}
                    mfaEnabled={profile.mfa_enabled || false}
                    onMFAChange={(enabled) => setProfile({ ...profile, mfa_enabled: enabled })}
                  />
                </motion.div>
              )}

              {/* Usage Stats Tab */}
              {activeTab === "usage" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <h2 className="text-2xl font-bold text-white mb-6">{t("profile.usageStats")}</h2>
                  
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="glass rounded-xl p-4 border border-[#27272a]">
                      <p className="text-gray-500 text-sm">{t("profile.totalActions")}</p>
                      <p className="text-3xl font-bold text-white">{usageStats?.total_actions || 0}</p>
                    </div>
                    <div className="glass rounded-xl p-4 border border-[#27272a]">
                      <p className="text-gray-500 text-sm">{t("profile.creditsUsed")}</p>
                      <p className="text-3xl font-bold text-purple-400">{usageStats?.total_credits_used || 0}</p>
                    </div>
                    <div className="glass rounded-xl p-4 border border-[#27272a]">
                      <p className="text-gray-500 text-sm">{t("profile.thisMonth")}</p>
                      <p className="text-3xl font-bold text-green-400">{usageStats?.monthly_actions || 0}</p>
                    </div>
                  </div>

                  <div className="glass rounded-xl p-6 border border-[#27272a]">
                    <h3 className="text-lg font-semibold text-white mb-4">{t("profile.byActionType")}</h3>
                    <div className="space-y-3">
                      {Object.entries(usageStats?.by_action || {}).map(([action, data]) => (
                        <div key={action} className="flex items-center justify-between">
                          <span className="text-gray-400 capitalize">{action.replace("_", " ")}</span>
                          <div className="text-right">
                            <span className="text-white font-medium">{data.count} {t("profile.times")}</span>
                            <span className="text-gray-500 text-sm ml-2">({data.credits} {t("profile.credits")})</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Favorites Tab */}
              {activeTab === "favorites" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <h2 className="text-2xl font-bold text-white mb-6">{t("profile.tabs.favorites")}</h2>
                  {favorites.length === 0 ? (
                    <div className="text-center py-16 glass rounded-xl border border-[#27272a]">
                      <Heart className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-500">{t("profile.noFavorites")}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      {favorites.map(fav => (
                        <div key={fav.id} className="glass rounded-xl p-4 border border-[#27272a]">
                          <p className="text-white font-medium">{fav.title}</p>
                          <p className="text-gray-500 text-sm capitalize">{fav.type}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Referrals Tab */}
              {activeTab === "referrals" && referrals && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <h2 className="text-2xl font-bold text-white mb-6">{t("profile.referralProgram")}</h2>
                  
                  <div className="glass rounded-xl p-6 border border-[#27272a] mb-6">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
                        <Gift className="w-7 h-7 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{t("profile.inviteFriends")}</h3>
                        <p className="text-gray-400">{t("profile.earnCreditsWhenPay") || "Earn 25 credits when your referral pays for a plan"}</p>
                      </div>
                    </div>

                    <div className="bg-[#1e1e24] rounded-lg p-4 flex items-center gap-3">
                      <Input 
                        value={referrals.referral_link} 
                        readOnly 
                        className="bg-transparent border-none text-gray-300 flex-1"
                      />
                      <Button onClick={copyReferralLink} className="btn-primary">
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>

                    <div className="grid grid-cols-4 gap-4 mt-6">
                      <div className="text-center p-4 bg-[#1e1e24] rounded-lg">
                        <p className="text-2xl font-bold text-white">{referrals.referrals_count}</p>
                        <p className="text-gray-500 text-sm">{t("profile.totalReferrals") || "Total Referrals"}</p>
                      </div>
                      <div className="text-center p-4 bg-[#1e1e24] rounded-lg">
                        <p className="text-2xl font-bold text-blue-400">{referrals.paid_referrals_count || 0}</p>
                        <p className="text-gray-500 text-sm">{t("profile.paidReferrals") || "Paid Plans"}</p>
                      </div>
                      <div className="text-center p-4 bg-[#1e1e24] rounded-lg">
                        <p className="text-2xl font-bold text-green-400">{referrals.credits_earned}</p>
                        <p className="text-gray-500 text-sm">{t("profile.creditsEarned") || "Credits earned"}</p>
                      </div>
                      <div className="text-center p-4 bg-[#1e1e24] rounded-lg">
                        <p className="text-2xl font-bold text-purple-400">{referrals.referral_code}</p>
                        <p className="text-gray-500 text-sm">{t("profile.yourCode") || "Your code"}</p>
                      </div>
                    </div>
                  </div>

                  {referrals.referrals?.length > 0 && (
                    <div className="glass rounded-xl p-6 border border-[#27272a]">
                      <h3 className="text-lg font-semibold text-white mb-4">{t("profile.yourReferrals")}</h3>
                      <div className="space-y-3">
                        {referrals.referrals.map(ref => (
                          <div key={ref.id} className="flex items-center justify-between py-2 border-b border-[#27272a] last:border-0">
                            <div className="flex items-center gap-3">
                              <span className="text-white">{ref.name}</span>
                              {ref.has_paid ? (
                                <span className="px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 text-xs">
                                  ✓ {t("profile.paid") || "Paid"}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 text-xs">
                                  {t("profile.pending") || "Pending"}
                                </span>
                              )}
                            </div>
                            <span className="text-gray-500 text-sm">{formatDate(ref.created_at)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Payments Tab */}
              {activeTab === "payments" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <h2 className="text-2xl font-bold text-white mb-6">{t("profile.paymentHistory")}</h2>
                  {payments.length === 0 ? (
                    <div className="text-center py-16 glass rounded-xl border border-[#27272a]">
                      <CreditCard className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-500">{t("profile.noPayments")}</p>
                      <Link to="/pricing">
                        <Button className="btn-primary mt-4">{t("profile.viewPlans")}</Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="glass rounded-xl border border-[#27272a] overflow-hidden">
                      <table className="w-full">
                        <thead className="bg-[#1e1e24]">
                          <tr>
                            <th className="text-left p-4 text-gray-400 font-medium">{t("profile.plan")}</th>
                            <th className="text-left p-4 text-gray-400 font-medium">{t("profile.amount") || "Amount"}</th>
                            <th className="text-left p-4 text-gray-400 font-medium">{t("profile.status") || "Status"}</th>
                            <th className="text-left p-4 text-gray-400 font-medium">{t("profile.date") || "Date"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map(payment => (
                            <tr key={payment.id} className="border-t border-[#27272a]">
                              <td className="p-4 text-white capitalize">{payment.plan_id}</td>
                              <td className="p-4 text-white">${payment.amount} {payment.currency.toUpperCase()}</td>
                              <td className="p-4">
                                <span className={`px-2 py-1 rounded-full text-xs ${
                                  payment.payment_status === "paid" 
                                    ? "bg-green-500/20 text-green-400"
                                    : payment.payment_status === "pending"
                                      ? "bg-yellow-500/20 text-yellow-400"
                                      : "bg-gray-500/20 text-gray-400"
                                }`}>
                                  {payment.payment_status}
                                </span>
                              </td>
                              <td className="p-4 text-gray-400">{formatDate(payment.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </motion.div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

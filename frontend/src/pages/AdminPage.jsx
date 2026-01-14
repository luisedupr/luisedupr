import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  ArrowLeft, Mail, User, Clock, CheckCircle, 
  XCircle, Loader2, Inbox, RefreshCw, Trash2
} from "lucide-react";
import { Button } from "../components/ui/button";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function AdminPage() {
  const { t, i18n } = useTranslation();
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState(null);

  useEffect(() => {
    if (!user?.is_admin) {
      toast.error("Acceso denegado - Solo administradores");
      navigate("/dashboard");
      return;
    }
    fetchMessages();
  }, [user, navigate]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/contact/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      } else if (res.status === 403) {
        toast.error("No tienes permisos de administrador");
        navigate("/dashboard");
      }
    } catch (e) {
      console.error(e);
      toast.error("Error al cargar mensajes");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const locale = i18n.language === "es" ? "es-ES" : i18n.language === "fr" ? "fr-FR" : "en-US";
    return new Date(dateStr).toLocaleString(locale);
  };

  if (!user?.is_admin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="admin-page">
      {/* Header */}
      <header className="glass border-b border-[#27272a] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/dashboard">
              <Button variant="ghost" className="text-gray-400 hover:text-white">
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t("common.dashboard")}
              </Button>
            </Link>
            <div className="h-6 w-px bg-[#27272a]" />
            <h1 className="text-xl font-bold text-white font-['Outfit']">
              {t("admin.title")}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher variant="compact" />
            <Button 
              variant="outline" 
              onClick={fetchMessages}
              className="border-[#27272a] text-white hover:bg-[#1e1e24]"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              {t("admin.refresh")}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="glass rounded-xl p-6 border border-[#27272a]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <Inbox className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{messages.length}</p>
                <p className="text-gray-500">{t("admin.totalMessages")}</p>
              </div>
            </div>
          </div>
          <div className="glass rounded-xl p-6 border border-[#27272a]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                <Clock className="w-6 h-6 text-yellow-400" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">
                  {messages.filter(m => m.status === "pending").length}
                </p>
                <p className="text-gray-500">{t("admin.pending")}</p>
              </div>
            </div>
          </div>
          <div className="glass rounded-xl p-6 border border-[#27272a]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">
                  {messages.filter(m => m.status === "resolved").length}
                </p>
                <p className="text-gray-500">{t("admin.resolved")}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Messages List */}
        <div className="glass rounded-2xl border border-[#27272a] overflow-hidden">
          <div className="p-6 border-b border-[#27272a]">
            <h2 className="text-xl font-bold text-white">{t("admin.contactMessages")}</h2>
            <p className="text-gray-500">{t("admin.contactMessagesDesc")}</p>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-full bg-[#1e1e24] flex items-center justify-center mx-auto mb-4">
                <Inbox className="w-10 h-10 text-gray-600" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">{t("admin.noMessages")}</h3>
              <p className="text-gray-500">{t("admin.messagesWillAppear")}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#27272a]">
              {messages.map((msg, idx) => (
                <motion.div
                  key={msg.id || idx}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`p-6 hover:bg-[#1e1e24]/50 cursor-pointer transition-colors ${
                    selectedMessage?.id === msg.id ? "bg-purple-500/10" : ""
                  }`}
                  onClick={() => setSelectedMessage(selectedMessage?.id === msg.id ? null : msg)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                        <User className="w-5 h-5 text-purple-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-white">{msg.name}</h3>
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            msg.status === "resolved" 
                              ? "bg-green-500/20 text-green-400" 
                              : "bg-yellow-500/20 text-yellow-400"
                          }`}>
                            {msg.status === "resolved" ? t("admin.resolved") : t("admin.pending")}
                          </span>
                        </div>
                        <p className="text-gray-400 text-sm flex items-center gap-2">
                          <Mail className="w-3 h-3" />
                          {msg.email}
                        </p>
                        <p className="text-white mt-2 font-medium">{msg.subject}</p>
                        
                        {selectedMessage?.id === msg.id && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            className="mt-4 p-4 bg-[#121217] rounded-lg"
                          >
                            <p className="text-gray-300 whitespace-pre-wrap">{msg.message}</p>
                            <div className="mt-4 pt-4 border-t border-[#27272a] flex items-center justify-between">
                              <span className="text-gray-500 text-sm flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                {formatDate(msg.created_at)}
                              </span>
                              <a 
                                href={`mailto:${msg.email}?subject=Re: ${msg.subject}`}
                                className="text-purple-400 hover:text-purple-300 text-sm flex items-center gap-1"
                              >
                                <Mail className="w-4 h-4" />
                                {t("admin.replyByEmail")}
                              </a>
                            </div>
                          </motion.div>
                        )}
                      </div>
                    </div>
                    <span className="text-gray-500 text-sm">
                      {formatDate(msg.created_at)}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

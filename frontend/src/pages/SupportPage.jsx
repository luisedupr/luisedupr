import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Send, MessageCircle, Mail, User, FileText, 
  ArrowLeft, Bot, Loader2, CheckCircle, Phone, MapPin,
  Clock, HelpCircle, X
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function SupportPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("chat");
  
  // Get welcome message based on current language
  const getWelcomeMessage = () => {
    const welcomeMessages = {
      es: "¡Hola! Soy el asistente de Robotica-AI. ¿En qué puedo ayudarte hoy?",
      en: "Hello! I'm the Robotica-AI assistant. How can I help you today?",
      fr: "Bonjour! Je suis l'assistant Robotica-AI. Comment puis-je vous aider aujourd'hui?",
      de: "Hallo! Ich bin der Robotica-AI Assistent. Wie kann ich Ihnen heute helfen?",
      pt: "Olá! Sou o assistente da Robotica-AI. Como posso ajudá-lo hoje?",
      zh: "你好！我是Robotica-AI助手。今天有什么可以帮您的？",
      ja: "こんにちは！Robotica-AIアシスタントです。本日はどのようなご用件でしょうか？",
      ko: "안녕하세요! Robotica-AI 어시스턴트입니다. 무엇을 도와드릴까요?",
      ar: "مرحباً! أنا مساعد Robotica-AI. كيف يمكنني مساعدتك اليوم؟",
      hi: "नमस्ते! मैं Robotica-AI सहायक हूं। आज मैं आपकी कैसे मदद कर सकता हूं?",
      it: "Ciao! Sono l'assistente di Robotica-AI. Come posso aiutarti oggi?",
      ru: "Привет! Я ассистент Robotica-AI. Чем могу помочь сегодня?"
    };
    return welcomeMessages[i18n.language] || welcomeMessages.en;
  };
  
  // Chat state
  const [chatMessages, setChatMessages] = useState([
    { role: "assistant", content: getWelcomeMessage() }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const chatEndRef = useRef(null);
  
  // Contact form state
  const [contactForm, setContactForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    subject: "",
    message: ""
  });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Update welcome message when language changes
  useEffect(() => {
    setChatMessages([{ role: "assistant", content: getWelcomeMessage() }]);
    setSessionId(null); // Reset session on language change
  }, [i18n.language]);

  useEffect(() => {
    if (user) {
      setContactForm(prev => ({
        ...prev,
        name: user.name || prev.name,
        email: user.email || prev.email
      }));
    }
  }, [user]);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;

    const userMessage = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setChatLoading(true);

    try {
      const res = await fetch(`${API}/support/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          session_id: sessionId,
          language: i18n.language
        })
      });

      const data = await res.json();
      setSessionId(data.session_id);
      setChatMessages(prev => [...prev, { role: "assistant", content: data.response }]);
    } catch (e) {
      const errorMessages = {
        es: "Lo siento, hubo un error. Por favor intenta de nuevo o contacta a support@robotica-aitech.com",
        en: "Sorry, there was an error. Please try again or contact support@robotica-aitech.com",
        fr: "Désolé, une erreur s'est produite. Veuillez réessayer ou contacter support@robotica-aitech.com",
        de: "Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kontaktieren Sie support@robotica-aitech.com",
        pt: "Desculpe, ocorreu um erro. Por favor, tente novamente ou entre em contato com support@robotica-aitech.com",
        zh: "抱歉，发生错误。请重试或联系 support@robotica-aitech.com",
        ja: "申し訳ありません、エラーが発生しました。もう一度お試しいただくか、support@robotica-aitech.com までご連絡ください",
        ko: "죄송합니다. 오류가 발생했습니다. 다시 시도하거나 support@robotica-aitech.com으로 문의해 주세요",
        ar: "عذراً، حدث خطأ. يرجى المحاولة مرة أخرى أو التواصل مع support@robotica-aitech.com",
        hi: "क्षमा करें, एक त्रुटि हुई। कृपया पुनः प्रयास करें या support@robotica-aitech.com से संपर्क करें",
        it: "Spiacente, si è verificato un errore. Riprova o contatta support@robotica-aitech.com",
        ru: "Извините, произошла ошибка. Пожалуйста, попробуйте снова или свяжитесь с support@robotica-aitech.com"
      };
      setChatMessages(prev => [...prev, { 
        role: "assistant", 
        content: errorMessages[i18n.language] || errorMessages.en
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const sendContactForm = async (e) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.subject || !contactForm.message) {
      toast.error(t("support.fillAllFields"));
      return;
    }

    setContactLoading(true);
    try {
      const res = await fetch(`${API}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactForm)
      });

      if (res.ok) {
        setContactSent(true);
        toast.success(t("support.messageSent"));
      } else {
        throw new Error("Error al enviar");
      }
    } catch (e) {
      toast.error(t("support.errorSending"));
    } finally {
      setContactLoading(false);
    }
  };

  const faqs = [
    {
      q: "¿Cómo funcionan los créditos?",
      a: "Los créditos se usan para cada generación de contenido. Chat usa 1 crédito, imágenes 5, videos 50, audio 3 y 3D 25 créditos."
    },
    {
      q: "¿Los créditos extra expiran?",
      a: "¡No! Los créditos que compras por separado nunca expiran y se suman a tu plan mensual."
    },
    {
      q: "¿Puedo cancelar mi suscripción?",
      a: "Sí, puedes cancelar en cualquier momento. Mantendrás acceso hasta el final del período pagado."
    },
    {
      q: "¿Qué métodos de pago aceptan?",
      a: "Aceptamos tarjetas de crédito/débito y criptomonedas (USDC) a través de Stripe."
    }
  ];

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="support-page">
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
            <Link to={user ? "/dashboard" : "/"}>
              <Button variant="outline" className="border-[#27272a] text-white hover:bg-[#1e1e24]">
                <ArrowLeft className="w-4 h-4 mr-2" />
                {user ? t("common.dashboard") : t("common.home")}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-24 pb-16 px-6">
        <div className="max-w-6xl mx-auto">
          {/* Hero */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 font-['Outfit']">
              {t("support.title")}
            </h1>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              {t("support.subtitle")}
            </p>
          </motion.div>

          {/* Tabs */}
          <div className="flex justify-center mb-8">
            <div className="inline-flex bg-[#1e1e24] rounded-xl p-1">
              <button
                onClick={() => setActiveTab("chat")}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  activeTab === "chat" 
                    ? "bg-purple-500 text-white" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <Bot className="w-4 h-4" />
                {t("support.chatTab")}
              </button>
              <button
                onClick={() => setActiveTab("contact")}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  activeTab === "contact" 
                    ? "bg-purple-500 text-white" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <Mail className="w-4 h-4" />
                {t("support.contactTab")}
              </button>
              <button
                onClick={() => setActiveTab("faq")}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  activeTab === "faq" 
                    ? "bg-purple-500 text-white" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <HelpCircle className="w-4 h-4" />
                {t("support.faqTab")}
              </button>
            </div>
          </div>

          {/* Chat Tab */}
          <AnimatePresence mode="wait">
            {activeTab === "chat" && (
              <motion.div
                key="chat"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-3xl mx-auto"
              >
                <div className="glass rounded-2xl border border-[#27272a] overflow-hidden">
                  {/* Chat Header */}
                  <div className="bg-gradient-to-r from-purple-500/20 to-pink-500/20 p-4 border-b border-[#27272a]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                        <Bot className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="text-white font-semibold">{t("support.chatAssistant")}</h3>
                        <p className="text-green-400 text-sm flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-green-400"></span>
                          {t("support.online")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Chat Messages */}
                  <div className="h-96 overflow-y-auto p-4 space-y-4">
                    {chatMessages.map((msg, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                          msg.role === "user" 
                            ? "bg-purple-500 text-white" 
                            : "bg-[#27272a] text-gray-200"
                        }`}>
                          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </motion.div>
                    ))}
                    {chatLoading && (
                      <div className="flex justify-start">
                        <div className="bg-[#27272a] rounded-2xl px-4 py-3">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 rounded-full bg-gray-400 typing-dot"></div>
                            <div className="w-2 h-2 rounded-full bg-gray-400 typing-dot"></div>
                            <div className="w-2 h-2 rounded-full bg-gray-400 typing-dot"></div>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Chat Input */}
                  <div className="p-4 border-t border-[#27272a]">
                    <div className="flex gap-2">
                      <Input
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && sendChatMessage()}
                        placeholder={t("support.typePlaceholder")}
                        className="bg-[#1e1e24] border-[#27272a] text-white"
                        disabled={chatLoading}
                      />
                      <Button 
                        onClick={sendChatMessage} 
                        disabled={chatLoading || !chatInput.trim()}
                        className="btn-primary"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Contact Tab */}
            {activeTab === "contact" && (
              <motion.div
                key="contact"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-4xl mx-auto"
              >
                <div className="grid md:grid-cols-2 gap-8">
                  {/* Contact Form */}
                  <div className="glass rounded-2xl border border-[#27272a] p-8">
                    {contactSent ? (
                      <div className="text-center py-8">
                        <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                          <CheckCircle className="w-8 h-8 text-green-400" />
                        </div>
                        <h3 className="text-xl font-bold text-white mb-2">{t("support.messageSent")}</h3>
                        <p className="text-gray-400 mb-4">{t("support.messageSuccess")}</p>
                        <Button onClick={() => {
                          setContactSent(false);
                          setContactForm({ ...contactForm, subject: "", message: "" });
                        }} variant="outline" className="border-[#27272a] text-white">
                          {t("support.sendAnother")}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-xl font-bold text-white mb-6">{t("support.contactTitle")}</h3>
                        <form onSubmit={sendContactForm} className="space-y-4">
                          <div>
                            <label className="text-sm text-gray-400 mb-1 block">{t("support.name")}</label>
                            <div className="relative">
                              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                              <Input
                                value={contactForm.name}
                                onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                                placeholder={t("support.namePlaceholder")}
                                className="pl-10 bg-[#1e1e24] border-[#27272a] text-white"
                                required
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-sm text-gray-400 mb-1 block">{t("support.email")}</label>
                            <div className="relative">
                              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                              <Input
                                type="email"
                                value={contactForm.email}
                                onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                                placeholder={t("support.emailPlaceholder")}
                                className="pl-10 bg-[#1e1e24] border-[#27272a] text-white"
                                required
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-sm text-gray-400 mb-1 block">{t("support.subject")}</label>
                            <div className="relative">
                              <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                              <Input
                                value={contactForm.subject}
                                onChange={(e) => setContactForm({...contactForm, subject: e.target.value})}
                                placeholder={t("support.subjectPlaceholder")}
                                className="pl-10 bg-[#1e1e24] border-[#27272a] text-white"
                                required
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-sm text-gray-400 mb-1 block">{t("support.message")}</label>
                            <Textarea
                              value={contactForm.message}
                              onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
                              placeholder={t("support.messagePlaceholder")}
                              className="bg-[#1e1e24] border-[#27272a] text-white min-h-32"
                              required
                            />
                          </div>
                          <Button type="submit" disabled={contactLoading} className="w-full btn-primary">
                            {contactLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Send className="w-4 h-4 mr-2" />
                                {t("support.sendMessage")}
                              </>
                            )}
                          </Button>
                        </form>
                      </>
                    )}
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-6">
                    <div className="glass rounded-2xl border border-[#27272a] p-6">
                      <h3 className="text-lg font-bold text-white mb-4">{t("support.contactInfo")}</h3>
                      <div className="space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                            <Mail className="w-5 h-5 text-purple-400" />
                          </div>
                          <div>
                            <p className="text-gray-400 text-sm">{t("support.email")}</p>
                            <a href="mailto:support@robotica-aitech.com" className="text-white hover:text-purple-400">
                              support@robotica-aitech.com
                            </a>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                            <Clock className="w-5 h-5 text-green-400" />
                          </div>
                          <div>
                            <p className="text-gray-400 text-sm">{t("support.businessHours")}</p>
                            <p className="text-white">{t("support.hoursDetails")}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <MessageCircle className="w-5 h-5 text-blue-400" />
                          </div>
                          <div>
                            <p className="text-gray-400 text-sm">{t("support.responseTime")}</p>
                            <p className="text-white">{t("support.responseDetails")}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="glass rounded-2xl border border-[#27272a] p-6 bg-gradient-to-br from-purple-500/10 to-pink-500/10">
                      <h3 className="text-lg font-bold text-white mb-2">{t("support.needQuickHelp")}</h3>
                      <p className="text-gray-400 text-sm mb-4">
                        {t("support.chatbotHelp")}
                      </p>
                      <Button onClick={() => setActiveTab("chat")} className="w-full btn-primary">
                        <Bot className="w-4 h-4 mr-2" />
                        {t("support.goToChat")}
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* FAQ Tab */}
            {activeTab === "faq" && (
              <motion.div
                key="faq"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-3xl mx-auto"
              >
                <div className="space-y-4">
                  {faqs.map((faq, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="glass rounded-xl border border-[#27272a] p-6"
                    >
                      <h4 className="text-white font-semibold mb-2 flex items-start gap-2">
                        <HelpCircle className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                        {faq.q}
                      </h4>
                      <p className="text-gray-400 ml-7">{faq.a}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-8 text-center">
                  <p className="text-gray-400 mb-4">{t("support.faqNotFound")}</p>
                  <div className="flex gap-4 justify-center">
                    <Button onClick={() => setActiveTab("chat")} variant="outline" className="border-[#27272a] text-white">
                      <Bot className="w-4 h-4 mr-2" />
                      {t("support.askChatbot")}
                    </Button>
                    <Button onClick={() => setActiveTab("contact")} className="btn-primary">
                      <Mail className="w-4 h-4 mr-2" />
                      {t("support.contactUs")}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

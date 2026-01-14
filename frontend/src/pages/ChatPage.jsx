import { useState, useEffect, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, MessageSquare, Send, Plus, Trash2, ArrowLeft,
  Loader2, Bot, User, Copy, Check, LogOut, Menu, X
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { ScrollArea } from "../components/ui/scroll-area";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Simple markdown renderer with image support
const renderMarkdown = (text) => {
  if (!text) return "";
  
  // Images (must be before other patterns)
  let html = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    return `<img src="${src}" alt="${alt}" class="max-w-full rounded-lg my-4 mx-auto block" style="max-height: 400px; object-fit: contain;" loading="lazy" />`;
  });
  
  // Code blocks
  html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre class="bg-[#1e1e24] p-4 rounded-lg my-2 overflow-x-auto"><code class="text-sm">${code.trim()}</code></pre>`;
  });
  
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="bg-[#1e1e24] px-1.5 py-0.5 rounded text-sm text-purple-300">$1</code>');
  
  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>');
  
  // Italic
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  
  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>');
  
  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-purple-400 hover:text-purple-300 underline">$1</a>');
  
  // Lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4">• $1</li>');
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="ml-4">$1</li>');
  
  // Line breaks
  html = html.replace(/\n/g, '<br/>');
  
  return html;
};

export default function ChatPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [chats, setChats] = useState([]);
  const [currentChat, setCurrentChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    fetchChats();
  }, []);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
      const chat = chats.find(c => c.id === chatId);
      setCurrentChat(chat);
    } else {
      setCurrentChat(null);
      setMessages([]);
    }
  }, [chatId, chats]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchChats = async () => {
    try {
      const res = await fetch(`${API}/chats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChats(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (id) => {
    try {
      const res = await fetch(`${API}/chats/${id}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setMessages(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const createNewChat = async () => {
    try {
      const res = await fetch(`${API}/chats`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title: "Nuevo chat" })
      });
      
      if (res.ok) {
        const chat = await res.json();
        setChats([chat, ...chats]);
        navigate(`/chat/${chat.id}`);
      }
    } catch (e) {
      toast.error("Error al crear chat");
    }
  };

  const deleteChat = async (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      await fetch(`${API}/chats/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      setChats(chats.filter(c => c.id !== id));
      if (chatId === id) {
        navigate("/chat");
      }
      toast.success("Chat eliminado");
    } catch (e) {
      toast.error("Error al eliminar");
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || sending) return;

    let targetChatId = chatId;

    // Create new chat if none selected
    if (!targetChatId) {
      try {
        const res = await fetch(`${API}/chats`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ title: "Nuevo chat" })
        });
        
        if (res.ok) {
          const chat = await res.json();
          setChats([chat, ...chats]);
          targetChatId = chat.id;
          navigate(`/chat/${chat.id}`, { replace: true });
        }
      } catch (e) {
        toast.error("Error al crear chat");
        return;
      }
    }

    const userMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: input,
      created_at: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch(`${API}/chats/${targetChatId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content: userMessage.content, chat_id: targetChatId })
      });

      if (res.ok) {
        const aiMessage = await res.json();
        setMessages(prev => [...prev, aiMessage]);
        fetchChats(); // Refresh chat list for updated titles
      } else {
        throw new Error("Error al enviar mensaje");
      }
    } catch (e) {
      toast.error("Error al obtener respuesta");
      setMessages(prev => prev.filter(m => m.id !== userMessage.id));
    } finally {
      setSending(false);
    }
  };

  const copyToClipboard = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      toast.success("Copiado al portapapeles");
    } catch (e) {
      toast.error("Error al copiar");
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex" data-testid="chat-page">
      {/* Mobile Menu Button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-[#1e1e24] text-white border border-[#27272a]"
        data-testid="mobile-menu-btn"
      >
        {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Sidebar Overlay for Mobile */}
      {sidebarOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:relative inset-y-0 left-0 z-40
        w-64 glass border-r border-[#27272a] flex flex-col flex-shrink-0
        transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-4 border-b border-[#27272a]">
          <Link to="/dashboard" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />
            {t("chat.dashboard")}
          </Link>
          <Button 
            onClick={() => { createNewChat(); setSidebarOpen(false); }}
            className="w-full btn-primary justify-center gap-2"
            data-testid="new-chat-sidebar-btn"
          >
            <Plus className="w-4 h-4" />
            {t("chat.newChat")}
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {chats.map(chat => (
              <Link key={chat.id} to={`/chat/${chat.id}`} onClick={() => setSidebarOpen(false)}>
                <div 
                  className={`p-3 rounded-lg flex items-center justify-between group transition-colors ${
                    chatId === chat.id 
                      ? "bg-purple-500/20 text-white" 
                      : "text-gray-400 hover:bg-[#1e1e24] hover:text-white"
                  }`}
                  data-testid={`chat-sidebar-item-${chat.id}`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <MessageSquare className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate text-sm">{chat.title}</span>
                  </div>
                  <button
                    onClick={(e) => deleteChat(chat.id, e)}
                    className="p-1 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Link>
            ))}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-[#27272a]">
          <LanguageSwitcher variant="compact" />
          <Button 
            variant="ghost" 
            onClick={logout}
            className="w-full justify-start gap-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 mt-2"
            data-testid="chat-logout-btn"
          >
            <LogOut className="w-4 h-4" />
            {t("dashboard.logout")}
          </Button>
        </div>
      </aside>
            {t("dashboard.logout")}
          </Button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col h-screen">
        {/* Header */}
        <header className="glass border-b border-[#27272a] px-6 py-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-white font-semibold font-['Outfit']">
              {currentChat?.title || "Robotica-AI"}
            </h1>
            <p className="text-gray-500 text-sm">Powered by GPT-5.2</p>
          </div>
        </header>

        {/* Messages */}
        <ScrollArea className="flex-1 p-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 && !chatId && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-20"
              >
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center mx-auto mb-6">
                  <Bot className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-3 font-['Outfit']">
                  {t("chat.howCanIHelp")}
                </h2>
                <p className="text-gray-400 max-w-md mx-auto">
                  {t("chat.aiIntro")}
                </p>
              </motion.div>
            )}

            <AnimatePresence>
              {messages.map((msg, i) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`flex gap-4 ${msg.role === "user" ? "justify-end" : ""}`}
                  data-testid={`message-${msg.id}`}
                >
                  {msg.role === "assistant" && (
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-5 h-5 text-white" />
                    </div>
                  )}
                  
                  <div className={`max-w-[80%] ${msg.role === "user" ? "order-first" : ""}`}>
                    <div 
                      className={`rounded-2xl px-4 py-3 ${
                        msg.role === "user" 
                          ? "bg-purple-500 text-white rounded-br-md" 
                          : "glass rounded-bl-md"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <div 
                          className="text-gray-200 markdown-content"
                          dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                    
                    {msg.role === "assistant" && (
                      <button
                        onClick={() => copyToClipboard(msg.content, msg.id)}
                        className="mt-2 text-gray-500 hover:text-gray-300 text-xs flex items-center gap-1 transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <><Check className="w-3 h-3" /> {t("chat.copied")}</>
                        ) : (
                          <><Copy className="w-3 h-3" /> {t("chat.copy")}</>
                        )}
                      </button>
                    )}
                  </div>

                  {msg.role === "user" && (
                    <div className="w-9 h-9 rounded-lg bg-[#1e1e24] flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {sending && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex gap-4"
              >
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="glass rounded-2xl rounded-bl-md px-4 py-3">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-purple-400 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-400 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-400 typing-dot"></div>
                  </div>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t border-[#27272a] p-4 pb-6 md:pb-4">
          <div className="max-w-3xl mx-auto">
            <div className="glass rounded-xl p-2 md:p-2 flex gap-2 items-end">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("chat.typePlaceholder")}
                className="flex-1 bg-transparent border-0 resize-none text-white placeholder:text-gray-500 focus-visible:ring-0 min-h-[100px] md:min-h-[60px] max-h-[200px] text-base"
                rows={3}
                data-testid="chat-input"
              />
              <Button
                onClick={sendMessage}
                disabled={!input.trim() || sending}
                className="btn-primary h-12 w-12 md:h-12 md:w-12 rounded-lg p-0 flex-shrink-0"
                data-testid="send-message-btn"
              >
                {sending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </Button>
            </div>
            <p className="text-center text-gray-500 text-xs mt-2">
              {t("chat.disclaimer")}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

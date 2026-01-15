import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, MessageSquare, Code, Plus, LogOut, ChevronRight, 
  Trash2, Folder, Clock, Sparkles, Image, Layout, Users, CreditCard, User, HelpCircle, Shield
} from "lucide-react";
import { Button } from "../components/ui/button";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NotificationBell } from "../components/NotificationBell";
import { CreditsDisplay } from "../components/CreditsDisplay";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function Dashboard() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [chats, setChats] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [chatsRes, projectsRes] = await Promise.all([
        fetch(`${API}/chats`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/projects`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      
      if (chatsRes.ok) setChats(await chatsRes.json());
      if (projectsRes.ok) setProjects(await projectsRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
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
        body: JSON.stringify({ title: t("chat.newChat") })
      });
      
      if (res.ok) {
        const chat = await res.json();
        navigate(`/chat/${chat.id}`);
      }
    } catch (e) {
      toast.error(t("chat.errorCreating"));
    }
  };

  const deleteChat = async (chatId, e) => {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      await fetch(`${API}/chats/${chatId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      setChats(chats.filter(c => c.id !== chatId));
      toast.success(t("dashboard.chatDeleted"));
    } catch (e) {
      toast.error(t("common.error"));
    }
  };

  const deleteProject = async (projectId, e) => {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      await fetch(`${API}/projects/${projectId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      setProjects(projects.filter(p => p.id !== projectId));
      toast.success(t("dashboard.projectDeleted"));
    } catch (e) {
      toast.error(t("common.error"));
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { 
      day: 'numeric', 
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="dashboard">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 glass border-r border-[#27272a] flex flex-col">
        <div className="p-6 border-b border-[#27272a]">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-lg font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Button 
            onClick={createNewChat}
            className="w-full btn-primary justify-start gap-3 h-11"
            data-testid="new-chat-btn"
          >
            <Plus className="w-5 h-5" />
            {t("dashboard.newChat")}
          </Button>

          <Link to="/chat">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <MessageSquare className="w-5 h-5" />
              {t("dashboard.chatAI")}
            </Button>
          </Link>

          <Link to="/projects">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Code className="w-5 h-5" />
              {t("dashboard.myProjects")}
            </Button>
          </Link>

          <Link to="/images">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Image className="w-5 h-5" />
              {t("studio.title")}
            </Button>
          </Link>

          <Link to="/studio">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Sparkles className="w-5 h-5" />
              {t("dashboard.studio")}
            </Button>
          </Link>

          <Link to="/templates">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Layout className="w-5 h-5" />
              {t("dashboard.templates")}
            </Button>
          </Link>

          <Link to="/explore">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Users className="w-5 h-5" />
              Explore
            </Button>
          </Link>

          <Link to="/pricing">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <CreditCard className="w-5 h-5" />
              Pricing
            </Button>
          </Link>

          <Link to="/support">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <HelpCircle className="w-5 h-5" />
              Soporte
            </Button>
          </Link>

          {user?.is_admin && (
            <Link to="/admin">
              <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-yellow-400 hover:text-yellow-300 hover:bg-yellow-500/10">
                <Shield className="w-5 h-5" />
                Panel Admin
              </Button>
            </Link>
          )}
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <CreditsDisplay />
          <div className="flex items-center gap-2 my-4">
            <LanguageSwitcher variant="compact" />
            <NotificationBell />
          </div>
          <Link to="/profile">
            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#1e1e24] transition-colors cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                <span className="text-purple-400 font-medium">
                  {user?.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
              <User className="w-4 h-4 text-gray-500" />
            </div>
          </Link>
          <Button 
            variant="ghost" 
            onClick={logout}
            className="w-full justify-start gap-3 h-10 mt-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10"
            data-testid="logout-btn"
          >
            <LogOut className="w-4 h-4" />
            {t("dashboard.logout")}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-3xl font-bold text-white mb-2 font-['Outfit']">
              {t("dashboard.hello")}, {user?.name}!
            </h1>
            <p className="text-gray-400 mb-8">{t("dashboard.whatCreate")}</p>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-12">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={createNewChat}
                className="glass rounded-xl p-6 text-left hover:border-purple-500/30 transition-colors group"
                data-testid="quick-chat-btn"
              >
                <div className="w-12 h-12 rounded-lg bg-purple-500/10 flex items-center justify-center mb-4 group-hover:bg-purple-500/20 transition-colors">
                  <MessageSquare className="w-6 h-6 text-purple-400" />
                </div>
                <h3 className="text-white font-semibold mb-1">{t("dashboard.newChat")}</h3>
                <p className="text-gray-500 text-sm">{t("dashboard.newChatDesc")}</p>
              </motion.button>

              <Link to="/projects?create=website">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="glass rounded-xl p-6 text-left hover:border-green-500/30 transition-colors group h-full"
                  data-testid="quick-website-btn"
                >
                  <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center mb-4 group-hover:bg-green-500/20 transition-colors">
                    <Folder className="w-6 h-6 text-green-400" />
                  </div>
                  <h3 className="text-white font-semibold mb-1">{t("dashboard.createWebsite")}</h3>
                  <p className="text-gray-500 text-sm">{t("dashboard.websiteDesc")}</p>
                </motion.div>
              </Link>

              <Link to="/projects?create=game">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="glass rounded-xl p-6 text-left hover:border-yellow-500/30 transition-colors group h-full"
                  data-testid="quick-game-btn"
                >
                  <div className="w-12 h-12 rounded-lg bg-yellow-500/10 flex items-center justify-center mb-4 group-hover:bg-yellow-500/20 transition-colors">
                    <Sparkles className="w-6 h-6 text-yellow-400" />
                  </div>
                  <h3 className="text-white font-semibold mb-1">{t("dashboard.createGame")}</h3>
                  <p className="text-gray-500 text-sm">{t("dashboard.gameDesc")}</p>
                </motion.div>
              </Link>

              <Link to="/studio">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="glass rounded-xl p-6 text-left hover:border-pink-500/30 transition-colors group h-full"
                  data-testid="quick-image-btn"
                >
                  <div className="w-12 h-12 rounded-lg bg-pink-500/10 flex items-center justify-center mb-4 group-hover:bg-pink-500/20 transition-colors">
                    <Image className="w-6 h-6 text-pink-400" />
                  </div>
                  <h3 className="text-white font-semibold mb-1">{t("dashboard.studio")}</h3>
                  <p className="text-gray-500 text-sm">{t("dashboard.studioDesc")}</p>
                </motion.div>
              </Link>

              <Link to="/templates">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="glass rounded-xl p-6 text-left hover:border-cyan-500/30 transition-colors group h-full"
                  data-testid="quick-templates-btn"
                >
                  <div className="w-12 h-12 rounded-lg bg-cyan-500/10 flex items-center justify-center mb-4 group-hover:bg-cyan-500/20 transition-colors">
                    <Layout className="w-6 h-6 text-cyan-400" />
                  </div>
                  <h3 className="text-white font-semibold mb-1">{t("dashboard.templates")}</h3>
                  <p className="text-gray-500 text-sm">{t("dashboard.templatesDesc")}</p>
                </motion.div>
              </Link>
            </div>

            {/* Recent Chats */}
            <section className="mb-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-white font-['Outfit']">{t("dashboard.recentChats")}</h2>
                <Link to="/chat" className="text-purple-400 hover:text-purple-300 text-sm flex items-center gap-1">
                  {t("dashboard.viewAll")} <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              {loading ? (
                <div className="glass rounded-xl p-8 flex justify-center">
                  <div className="flex gap-2">
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                  </div>
                </div>
              ) : chats.length === 0 ? (
                <div className="glass rounded-xl p-8 text-center">
                  <MessageSquare className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">{t("dashboard.noChats")}</p>
                  <Button onClick={createNewChat} className="btn-primary mt-4">
                    {t("dashboard.createFirst")}
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3">
                  {chats.slice(0, 5).map((chat, i) => (
                    <Link key={chat.id} to={`/chat/${chat.id}`}>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="glass rounded-xl p-4 flex items-center justify-between hover:border-purple-500/30 transition-colors group"
                        data-testid={`chat-item-${chat.id}`}
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                            <MessageSquare className="w-5 h-5 text-purple-400" />
                          </div>
                          <div>
                            <h3 className="text-white font-medium">{chat.title}</h3>
                            <p className="text-gray-500 text-sm flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(chat.updated_at)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => deleteChat(chat.id, e)}
                            className="p-2 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                            data-testid={`delete-chat-${chat.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <ChevronRight className="w-5 h-5 text-gray-500" />
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Projects */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-white font-['Outfit']">{t("dashboard.recentProjects")}</h2>
                <Link to="/projects" className="text-purple-400 hover:text-purple-300 text-sm flex items-center gap-1">
                  {t("dashboard.viewAll")} <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              {loading ? (
                <div className="glass rounded-xl p-8 flex justify-center">
                  <div className="flex gap-2">
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                    <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                  </div>
                </div>
              ) : projects.length === 0 ? (
                <div className="glass rounded-xl p-8 text-center">
                  <Code className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">{t("dashboard.noProjects")}</p>
                  <Link to="/projects">
                    <Button className="btn-primary mt-4">{t("dashboard.createFirst")}</Button>
                  </Link>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.slice(0, 6).map((project, i) => (
                    <Link key={project.id} to={`/editor/${project.id}`}>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="glass rounded-xl p-5 hover:border-purple-500/30 transition-colors group"
                        data-testid={`project-item-${project.id}`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            project.type === 'website' ? 'bg-blue-500/10' :
                            project.type === 'game' ? 'bg-yellow-500/10' : 'bg-green-500/10'
                          }`}>
                            <Code className={`w-5 h-5 ${
                              project.type === 'website' ? 'text-blue-400' :
                              project.type === 'game' ? 'text-yellow-400' : 'text-green-400'
                            }`} />
                          </div>
                          <button
                            onClick={(e) => deleteProject(project.id, e)}
                            className="p-1.5 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <h3 className="text-white font-medium mb-1">{project.name}</h3>
                        <p className="text-gray-500 text-sm capitalize">{project.type}</p>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

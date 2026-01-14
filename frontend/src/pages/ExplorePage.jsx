import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Globe, Code, Gamepad2, Layers, Search, Copy, Eye, 
  ArrowLeft, Users, TrendingUp, Sparkles, LogOut, ExternalLink
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const typeIcons = {
  website: Globe,
  app: Layers,
  game: Gamepad2
};

const typeColors = {
  website: "from-blue-500 to-cyan-500",
  app: "from-purple-500 to-pink-500",
  game: "from-green-500 to-emerald-500"
};

export default function ExplorePage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [previewProject, setPreviewProject] = useState(null);

  useEffect(() => {
    fetchProjects();
  }, [filter]);

  const fetchProjects = async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.append("type", filter);
      
      const res = await fetch(`${API}/explore?${params}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const cloneProject = async (projectId) => {
    if (!token) {
      toast.error(t("explore.loginToClone"));
      navigate("/auth");
      return;
    }
    
    try {
      const res = await fetch(`${API}/projects/${projectId}/clone`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.ok) {
        const cloned = await res.json();
        toast.success(t("explore.cloneSuccess"));
        navigate(`/editor/${cloned.id}`);
      } else {
        toast.error(t("explore.cloneError"));
      }
    } catch (e) {
      toast.error(t("explore.cloneError"));
    }
  };

  const filteredProjects = projects.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.description?.toLowerCase().includes(search.toLowerCase())
  );

  const generatePreviewHtml = (project) => {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>${project.css_code}</style>
      </head>
      <body>
        ${project.html_code}
        <script>${project.js_code}</script>
      </body>
      </html>
    `;
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="explore-page">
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
          <Link to={user ? "/dashboard" : "/"}>
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <ArrowLeft className="w-5 h-5" />
              {user ? t("common.dashboard") : t("common.home")}
            </Button>
          </Link>
          
          <div className="pt-4 border-t border-[#27272a] mt-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-3 px-3">{t("explore.filter")}</p>
            {[
              { id: "all", label: t("explore.allProjects"), icon: Sparkles },
              { id: "website", label: t("explore.websites"), icon: Globe },
              { id: "app", label: t("explore.apps"), icon: Layers },
              { id: "game", label: t("explore.games"), icon: Gamepad2 }
            ].map(item => (
              <Button
                key={item.id}
                variant="ghost"
                onClick={() => setFilter(item.id)}
                className={`w-full justify-start gap-3 h-10 mb-1 ${
                  filter === item.id 
                    ? "bg-purple-500/20 text-purple-400" 
                    : "text-gray-400 hover:text-white hover:bg-[#1e1e24]"
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Button>
            ))}
          </div>
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <LanguageSwitcher variant="compact" />
          {user ? (
            <>
              <div className="flex items-center gap-3 my-4">
                <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                  <span className="text-purple-400 font-medium">{user?.name?.charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                  <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                </div>
              </div>
              <Button variant="ghost" onClick={logout} className="w-full justify-start gap-3 h-10 text-gray-400 hover:text-red-400 hover:bg-red-500/10">
                <LogOut className="w-4 h-4" />
                {t("dashboard.logout")}
              </Button>
            </>
          ) : (
            <Link to="/auth">
              <Button className="w-full btn-primary mt-4">
                {t("explore.signInToClone")}
              </Button>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8 min-h-screen">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 via-blue-500 to-purple-500 flex items-center justify-center">
                <Users className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white font-['Outfit']">{t("explore.title")}</h1>
                <p className="text-gray-400">{t("explore.subtitle")}</p>
              </div>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("explore.searchPlaceholder")}
                className="pl-10 bg-[#121217] border-[#27272a] text-white h-12"
                data-testid="explore-search"
              />
            </div>
          </motion.div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="glass rounded-xl p-4 border border-[#27272a]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{projects.filter(p => p.type === "website").length}</p>
                  <p className="text-sm text-gray-500">{t("explore.websites")}</p>
                </div>
              </div>
            </div>
            <div className="glass rounded-xl p-4 border border-[#27272a]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{projects.filter(p => p.type === "app").length}</p>
                  <p className="text-sm text-gray-500">{t("explore.apps")}</p>
                </div>
              </div>
            </div>
            <div className="glass rounded-xl p-4 border border-[#27272a]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Gamepad2 className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{projects.filter(p => p.type === "game").length}</p>
                  <p className="text-sm text-gray-500">{t("explore.games")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Projects Grid */}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
              </div>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-full bg-[#1e1e24] flex items-center justify-center mx-auto mb-4">
                <Code className="w-10 h-10 text-gray-600" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">{t("explore.noProjects")}</h3>
              <p className="text-gray-500">{t("explore.beFirst")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProjects.map((project, index) => {
                const TypeIcon = typeIcons[project.type] || Code;
                return (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="glass rounded-2xl overflow-hidden border border-[#27272a] hover:border-purple-500/50 transition-all group"
                    data-testid={`explore-project-${project.id}`}
                  >
                    {/* Preview thumbnail */}
                    <div className="h-40 bg-[#1e1e24] relative overflow-hidden">
                      <iframe
                        srcDoc={generatePreviewHtml(project)}
                        className="w-full h-full transform scale-50 origin-top-left pointer-events-none"
                        style={{ width: "200%", height: "200%" }}
                        title={project.name}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121217] to-transparent opacity-60" />
                      <div className={`absolute top-3 left-3 px-2 py-1 rounded-full bg-gradient-to-r ${typeColors[project.type]} text-white text-xs font-medium flex items-center gap-1`}>
                        <TypeIcon className="w-3 h-3" />
                        {project.type}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-4">
                      <h3 className="text-lg font-semibold text-white mb-1 truncate">{project.name}</h3>
                      <p className="text-sm text-gray-500 mb-3 line-clamp-2">{project.description || "No description"}</p>
                      
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {project.author_name || "Anonymous"}
                        </span>
                        <span className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          {project.clone_count || 0} {t("explore.clones")}
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewProject(project)}
                          className="flex-1 border-[#27272a] text-gray-300 hover:text-white hover:bg-[#1e1e24]"
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          {t("explore.preview")}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => cloneProject(project.id)}
                          className="flex-1 btn-primary"
                          data-testid={`clone-btn-${project.id}`}
                        >
                          <Copy className="w-4 h-4 mr-1" />
                          {t("explore.clone")}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Preview Modal */}
      {previewProject && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-8" onClick={() => setPreviewProject(null)}>
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#121217] rounded-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden border border-[#27272a]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#27272a]">
              <div>
                <h3 className="text-lg font-semibold text-white">{previewProject.name}</h3>
                <p className="text-sm text-gray-500">by {previewProject.author_name}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => cloneProject(previewProject.id)}
                  className="btn-primary"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  {t("explore.clone")}
                </Button>
                <Button variant="ghost" onClick={() => setPreviewProject(null)} className="text-gray-400">
                  {t("common.close")}
                </Button>
              </div>
            </div>
            <div className="h-[60vh]">
              <iframe
                srcDoc={generatePreviewHtml(previewProject)}
                className="w-full h-full bg-white"
                title={previewProject.name}
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

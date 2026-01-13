import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Code, Globe, Gamepad2, Smartphone, Box, ArrowLeft, 
  Search, LogOut, Play
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const categoryIcons = {
  all: Box,
  websites: Globe,
  apps: Smartphone,
  games: Gamepad2,
  components: Code
};

export default function TemplatesPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const res = await fetch(`${API}/templates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setTemplates(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleUseTemplate = async (template) => {
    try {
      const res = await fetch(`${API}/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: template.name,
          type: template.category === "components" ? "website" : template.category === "websites" ? "website" : template.category,
          description: template.description
        })
      });

      if (res.ok) {
        const project = await res.json();
        
        // Update with template code
        await fetch(`${API}/projects/${project.id}/code`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            html_code: template.html,
            css_code: template.css,
            js_code: template.js
          })
        });

        toast.success(t("projects.projectCreated"));
        navigate(`/editor/${project.id}`);
      }
    } catch (e) {
      toast.error("Error creating project");
    }
  };

  const filteredTemplates = templates.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         t.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "all" || t.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = ["all", "websites", "apps", "games", "components"];

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="templates-page">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 glass border-r border-[#27272a] flex flex-col">
        <div className="p-6 border-b border-[#27272a]">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-lg font-bold text-white font-['Outfit']">Robotica AI</span>
          </Link>
        </div>

        <nav className="flex-1 p-4">
          <Link to="/dashboard">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24] mb-4">
              <ArrowLeft className="w-5 h-5" />
              {t("chat.dashboard")}
            </Button>
          </Link>

          <div className="space-y-1">
            {categories.map(cat => {
              const Icon = categoryIcons[cat];
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors ${
                    isActive 
                      ? "bg-purple-500/20 text-purple-400" 
                      : "text-gray-400 hover:bg-[#1e1e24] hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {t(`templates.categories.${cat}`)}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <LanguageSwitcher variant="compact" />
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
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-3xl font-bold text-white font-['Outfit']">{t("templates.title")}</h1>
                <p className="text-gray-400 mt-1">{t("templates.subtitle")}</p>
              </div>
            </div>

            {/* Search */}
            <div className="relative mb-8">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("projects.searchPlaceholder")}
                className="pl-12 bg-[#121217] border-[#27272a] text-white h-12"
              />
            </div>

            {/* Templates Grid */}
            {loading ? (
              <div className="glass rounded-xl p-12 flex justify-center">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                </div>
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="glass rounded-xl p-12 text-center">
                <Code className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No templates found</h3>
                <p className="text-gray-400">Try a different search or category</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTemplates.map((template, i) => {
                  const Icon = categoryIcons[template.category] || Code;
                  return (
                    <motion.div
                      key={template.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="glass rounded-xl overflow-hidden hover:border-purple-500/30 transition-colors group"
                    >
                      {/* Preview */}
                      <div className="h-40 bg-[#1e1e24] relative overflow-hidden">
                        <iframe
                          srcDoc={`<!DOCTYPE html><html><head><style>${template.css}</style></head><body style="margin:0;transform:scale(0.5);transform-origin:0 0;width:200%;height:200%;">${template.html.replace(/<!DOCTYPE html>|<html>|<\/html>|<head>[\s\S]*<\/head>|<body>|<\/body>/gi, '')}</body></html>`}
                          className="w-full h-full border-0 pointer-events-none"
                          title={template.name}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#121217] to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-4">
                          <Button onClick={() => handleUseTemplate(template)} size="sm" className="btn-primary">
                            <Play className="w-4 h-4 mr-2" />
                            {t("templates.use")}
                          </Button>
                        </div>
                      </div>

                      {/* Info */}
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            template.category === 'websites' ? 'bg-blue-500/10' :
                            template.category === 'apps' ? 'bg-green-500/10' :
                            template.category === 'games' ? 'bg-yellow-500/10' : 'bg-purple-500/10'
                          }`}>
                            <Icon className={`w-4 h-4 ${
                              template.category === 'websites' ? 'text-blue-400' :
                              template.category === 'apps' ? 'text-green-400' :
                              template.category === 'games' ? 'text-yellow-400' : 'text-purple-400'
                            }`} />
                          </div>
                          <span className="text-xs text-gray-500 capitalize">{template.category}</span>
                        </div>
                        <h3 className="text-white font-semibold mb-1">{template.name}</h3>
                        <p className="text-gray-400 text-sm line-clamp-2">{template.description}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}

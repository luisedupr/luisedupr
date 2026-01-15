import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Code, Globe, Gamepad2, Smartphone, Plus, Trash2, 
  ArrowLeft, Folder, Clock, Search, LogOut, Share2, Lock
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from "../components/ui/dialog";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "../components/ui/select";
import { Textarea } from "../components/ui/textarea";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NotificationBell } from "../components/NotificationBell";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ProjectsPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const projectTypes = [
    { value: "website", label: t("projects.website"), icon: Globe, color: "blue" },
    { value: "app", label: t("projects.app"), icon: Smartphone, color: "green" },
    { value: "game", label: t("projects.game"), icon: Gamepad2, color: "yellow" }
  ];
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: "",
    type: "website",
    description: ""
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchProjects();
    
    // Check if we should open create modal
    const createType = searchParams.get("create");
    if (createType && ["website", "app", "game"].includes(createType)) {
      setNewProject(prev => ({ ...prev, type: createType }));
      setShowCreateModal(true);
    }
  }, [searchParams]);

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API}/projects`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setProjects(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const createProject = async () => {
    if (!newProject.name.trim()) {
      toast.error(t("projects.nameRequired"));
      return;
    }

    setCreating(true);
    try {
      const res = await fetch(`${API}/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(newProject)
      });

      if (res.ok) {
        const project = await res.json();
        toast.success(t("projects.projectCreated"));
        navigate(`/editor/${project.id}`);
      } else {
        throw new Error("Error al crear proyecto");
      }
    } catch (e) {
      toast.error("Error al crear proyecto");
    } finally {
      setCreating(false);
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
      toast.error("Error al eliminar");
    }
  };

  const togglePublish = async (projectId, e) => {
    e.preventDefault();
    e.stopPropagation();
    
    try {
      const res = await fetch(`${API}/projects/${projectId}/publish`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(projects.map(p => 
          p.id === projectId ? { ...p, is_public: data.is_public } : p
        ));
        toast.success(data.is_public ? "¡Proyecto publicado!" : "Proyecto ahora es privado");
      }
    } catch (e) {
      toast.error("Error al cambiar visibilidad");
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', { 
      day: 'numeric', 
      month: 'short',
      year: 'numeric'
    });
  };

  const filteredProjects = projects.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getTypeInfo = (type) => projectTypes.find(t => t.value === type) || projectTypes[0];

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="projects-page">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 glass border-r border-[#27272a] flex flex-col">
        <div className="p-6 border-b border-[#27272a]">
          <Link to="/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-lg font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Button 
            onClick={() => setShowCreateModal(true)}
            className="w-full btn-primary justify-start gap-3 h-11"
            data-testid="new-project-btn"
          >
            <Plus className="w-5 h-5" />
            Nuevo Proyecto
          </Button>

          <Link to="/dashboard">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <ArrowLeft className="w-5 h-5" />
              {t("chat.dashboard")}
            </Button>
          </Link>

          <Link to="/chat">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24]">
              <Code className="w-5 h-5" />
              {t("dashboard.chatAI")}
            </Button>
          </Link>
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <div className="flex items-center gap-2 mb-4">
            <LanguageSwitcher variant="compact" />
            <NotificationBell />
          </div>
          <div className="flex items-center gap-3 my-4">
            <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
              <span className="text-purple-400 font-medium">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 truncate">{user?.email}</p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            onClick={logout}
            className="w-full justify-start gap-3 h-10 text-gray-400 hover:text-red-400 hover:bg-red-500/10"
            data-testid="projects-logout-btn"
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
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-3xl font-bold text-white font-['Outfit']">{t("projects.title")}</h1>
                <p className="text-gray-400 mt-1">{projects.length} {t("projects.projectsCount")}</p>
              </div>
              <Button 
                onClick={() => setShowCreateModal(true)}
                className="btn-primary"
                data-testid="header-new-project-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                {t("projects.newProject")}
              </Button>
            </div>

            {/* Search */}
            <div className="relative mb-8">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("projects.searchPlaceholder")}
                className="pl-12 bg-[#121217] border-[#27272a] text-white h-12"
                data-testid="search-projects-input"
              />
            </div>

            {/* Project Type Cards */}
            <div className="grid md:grid-cols-3 gap-4 mb-8">
              {projectTypes.map(type => {
                const count = projects.filter(p => p.type === type.value).length;
                return (
                  <motion.button
                    key={type.value}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setNewProject(prev => ({ ...prev, type: type.value }));
                      setShowCreateModal(true);
                    }}
                    className={`glass rounded-xl p-5 text-left hover:border-${type.color}-500/30 transition-colors`}
                    data-testid={`create-${type.value}-btn`}
                  >
                    <div className={`w-12 h-12 rounded-lg bg-${type.color}-500/10 flex items-center justify-center mb-3`}>
                      <type.icon className={`w-6 h-6 text-${type.color}-400`} />
                    </div>
                    <h3 className="text-white font-semibold">{type.label}</h3>
                    <p className="text-gray-500 text-sm">{count} proyectos</p>
                  </motion.button>
                );
              })}
            </div>

            {/* Projects Grid */}
            {loading ? (
              <div className="glass rounded-xl p-12 flex justify-center">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
                </div>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="glass rounded-xl p-12 text-center">
                <Folder className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">
                  {searchQuery ? "No se encontraron proyectos" : "No tienes proyectos"}
                </h3>
                <p className="text-gray-400 mb-6">
                  {searchQuery 
                    ? "Intenta con otro término de búsqueda" 
                    : "Crea tu primer proyecto y empieza a construir con IA"
                  }
                </p>
                {!searchQuery && (
                  <Button onClick={() => setShowCreateModal(true)} className="btn-primary">
                    <Plus className="w-4 h-4 mr-2" />
                    Crear Proyecto
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProjects.map((project, i) => {
                  const typeInfo = getTypeInfo(project.type);
                  return (
                    <Link key={project.id} to={`/editor/${project.id}`}>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="glass rounded-xl p-5 hover:border-purple-500/30 transition-colors group h-full"
                        data-testid={`project-card-${project.id}`}
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-12 h-12 rounded-lg bg-${typeInfo.color}-500/10 flex items-center justify-center`}>
                              <typeInfo.icon className={`w-6 h-6 text-${typeInfo.color}-400`} />
                            </div>
                            {project.is_public && (
                              <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded-full">
                                {t("projects.public")}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => togglePublish(project.id, e)}
                              className={`p-2 ${project.is_public ? 'text-green-400 hover:text-gray-400' : 'text-gray-500 hover:text-green-400'}`}
                              title={project.is_public ? t("projects.makePrivate") : t("projects.publish")}
                              data-testid={`publish-project-${project.id}`}
                            >
                              {project.is_public ? <Lock className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={(e) => deleteProject(project.id, e)}
                              className="p-2 text-gray-500 hover:text-red-400"
                              data-testid={`delete-project-${project.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        
                        <h3 className="text-white font-semibold mb-1 truncate">{project.name}</h3>
                        <p className="text-gray-500 text-sm mb-3 capitalize">{typeInfo.label}</p>
                        
                        {project.description && (
                          <p className="text-gray-400 text-sm mb-3 line-clamp-2">{project.description}</p>
                        )}
                        
                        <div className="flex items-center gap-1 text-gray-500 text-xs">
                          <Clock className="w-3 h-3" />
                          {formatDate(project.updated_at)}
                        </div>
                      </motion.div>
                    </Link>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      </main>

      {/* Create Project Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="bg-[#121217] border-[#27272a] text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-['Outfit']">{t("projects.createTitle")}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="project-name" className="text-gray-300">{t("projects.projectName")}</Label>
              <Input
                id="project-name"
                value={newProject.name}
                onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                placeholder={t("projects.projectNamePlaceholder")}
                className="bg-[#1e1e24] border-[#27272a] text-white"
                data-testid="project-name-input"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300">{t("projects.projectType")}</Label>
              <Select 
                value={newProject.type} 
                onValueChange={(value) => setNewProject({ ...newProject, type: value })}
              >
                <SelectTrigger className="bg-[#1e1e24] border-[#27272a] text-white" data-testid="project-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1e1e24] border-[#27272a]">
                  {projectTypes.map(type => (
                    <SelectItem key={type.value} value={type.value} className="text-white hover:bg-[#27272a]">
                      <div className="flex items-center gap-2">
                        <type.icon className="w-4 h-4" />
                        {type.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="project-desc" className="text-gray-300">{t("projects.descriptionOptional")}</Label>
              <Textarea
                id="project-desc"
                value={newProject.description}
                onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                placeholder={t("projects.descriptionPlaceholder")}
                className="bg-[#1e1e24] border-[#27272a] text-white resize-none"
                rows={3}
                data-testid="project-description-input"
              />
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="ghost" 
              onClick={() => setShowCreateModal(false)}
              className="text-gray-400"
            >
              {t("common.cancel")}
            </Button>
            <Button 
              onClick={createProject}
              disabled={creating || !newProject.name.trim()}
              className="btn-primary"
              data-testid="create-project-submit"
            >
              {creating ? t("projects.creating") : t("projects.createProject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Play, Save, Wand2, ArrowLeft, Code, Eye, 
  Loader2, Copy, Check, FileCode, FileType, Braces, LogOut,
  RefreshCw, Download, Maximize2, Minimize2
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { oneDark } from "@codemirror/theme-one-dark";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function CodeEditorPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const { projectId } = useParams();
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState("html");
  const [prompt, setPrompt] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [code, setCode] = useState({
    html: "",
    css: "",
    js: ""
  });

  useEffect(() => {
    fetchProject();
  }, [projectId]);

  useEffect(() => {
    if (project) {
      setCode({
        html: project.html_code || "",
        css: project.css_code || "",
        js: project.js_code || ""
      });
    }
  }, [project]);

  const fetchProject = async () => {
    try {
      const res = await fetch(`${API}/projects/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setProject(await res.json());
      } else {
        toast.error("Proyecto no encontrado");
        navigate("/projects");
      }
    } catch (e) {
      console.error(e);
      toast.error("Error al cargar proyecto");
    } finally {
      setLoading(false);
    }
  };

  const saveProject = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/projects/${projectId}/code`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          html_code: code.html,
          css_code: code.css,
          js_code: code.js
        })
      });

      if (res.ok) {
        toast.success(t("editor.saved"));
      } else {
        throw new Error("Error al guardar");
      }
    } catch (e) {
      toast.error("Error al guardar proyecto");
    } finally {
      setSaving(false);
    }
  };

  const generateCode = async () => {
    if (!prompt.trim()) {
      toast.error("Escribe una descripción de lo que quieres crear");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch(`${API}/projects/${projectId}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          project_id: projectId,
          prompt: prompt
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setProject(updated);
        setCode({
          html: updated.html_code,
          css: updated.css_code,
          js: updated.js_code
        });
        toast.success(t("editor.codeGenerated"));
        setShowPrompt(false);
        setPrompt("");
      } else {
        const error = await res.json();
        throw new Error(error.detail || "Error al generar código");
      }
    } catch (e) {
      toast.error(e.message || "Error al generar código");
    } finally {
      setGenerating(false);
    }
  };

  const getPreviewContent = useCallback(() => {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${code.css}</style>
</head>
<body>
  ${code.html.replace(/<!DOCTYPE html>|<html>|<\/html>|<head>[\s\S]*<\/head>|<body>|<\/body>/gi, '')}
  <script>${code.js}</script>
</body>
</html>`;
  }, [code]);

  const refreshPreview = () => {
    if (iframeRef.current) {
      const iframe = iframeRef.current;
      iframe.srcdoc = getPreviewContent();
    }
  };

  useEffect(() => {
    const timer = setTimeout(refreshPreview, 500);
    return () => clearTimeout(timer);
  }, [code, getPreviewContent]);

  const downloadProject = () => {
    const fullHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${project?.name || "Mi Proyecto"}</title>
  <style>
${code.css}
  </style>
</head>
<body>
${code.html.replace(/<!DOCTYPE html>|<html>|<\/html>|<head>[\s\S]*<\/head>|<body>|<\/body>/gi, '')}
  <script>
${code.js}
  </script>
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project?.name || "proyecto"}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("editor.downloaded"));
  };

  const copyCode = async () => {
    const fullCode = `<!-- HTML -->\n${code.html}\n\n/* CSS */\n${code.css}\n\n// JavaScript\n${code.js}`;
    await navigator.clipboard.writeText(fullCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(t("editor.codeCopied"));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
          <div className="w-3 h-3 rounded-full bg-purple-500 typing-dot"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] flex flex-col" data-testid="code-editor-page">
      {/* Header */}
      <header className="glass border-b border-[#27272a] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/projects" className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t("editor.projects")}</span>
          </Link>
          
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-white font-semibold text-sm sm:text-base font-['Outfit']">{project?.name}</h1>
              <p className="text-gray-500 text-xs capitalize">{project?.type}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPrompt(!showPrompt)}
            className="text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
            data-testid="ai-generate-toggle"
          >
            <Wand2 className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">{t("editor.generateWithAI")}</span>
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={copyCode}
            className="text-gray-400 hover:text-white"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={downloadProject}
            className="text-gray-400 hover:text-white"
            data-testid="download-project-btn"
          >
            <Download className="w-4 h-4" />
          </Button>

          <Button
            onClick={saveProject}
            disabled={saving}
            className="btn-primary"
            size="sm"
            data-testid="save-project-btn"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            <span className="hidden sm:inline">{t("editor.save")}</span>
          </Button>

          <Button 
            variant="ghost" 
            size="sm"
            onClick={logout}
            className="text-gray-400 hover:text-red-400"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* AI Prompt Bar */}
      {showPrompt && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass border-b border-[#27272a] px-4 py-3"
        >
          <div className="flex gap-3 max-w-4xl mx-auto">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t("editor.promptPlaceholder")}
              className="flex-1 bg-[#1e1e24] border-[#27272a] text-white resize-none h-12 py-3"
              data-testid="ai-prompt-input"
            />
            <Button
              onClick={generateCode}
              disabled={generating || !prompt.trim()}
              className="btn-primary h-12 px-6"
              data-testid="generate-code-btn"
            >
              {generating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-2" />
                  Generar
                </>
              )}
            </Button>
          </div>
        </motion.div>
      )}

      {/* Main Editor Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Code Editor Panel */}
        <div className={`flex flex-col ${fullscreen ? "hidden" : "w-1/2"} border-r border-[#27272a]`}>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
            <TabsList className="glass border-b border-[#27272a] rounded-none px-2 py-1 h-auto justify-start gap-1">
              <TabsTrigger 
                value="html" 
                className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-400 rounded-lg px-4 py-2"
                data-testid="html-tab"
              >
                <FileCode className="w-4 h-4 mr-2" />
                HTML
              </TabsTrigger>
              <TabsTrigger 
                value="css" 
                className="data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-400 rounded-lg px-4 py-2"
                data-testid="css-tab"
              >
                <FileType className="w-4 h-4 mr-2" />
                CSS
              </TabsTrigger>
              <TabsTrigger 
                value="js" 
                className="data-[state=active]:bg-yellow-500/20 data-[state=active]:text-yellow-400 rounded-lg px-4 py-2"
                data-testid="js-tab"
              >
                <Braces className="w-4 h-4 mr-2" />
                JS
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-hidden">
              <TabsContent value="html" className="h-full m-0">
                <CodeMirror
                  value={code.html}
                  height="100%"
                  theme={oneDark}
                  extensions={[html()]}
                  onChange={(value) => setCode(prev => ({ ...prev, html: value }))}
                  className="h-full text-sm"
                  data-testid="html-editor"
                />
              </TabsContent>
              <TabsContent value="css" className="h-full m-0">
                <CodeMirror
                  value={code.css}
                  height="100%"
                  theme={oneDark}
                  extensions={[css()]}
                  onChange={(value) => setCode(prev => ({ ...prev, css: value }))}
                  className="h-full text-sm"
                  data-testid="css-editor"
                />
              </TabsContent>
              <TabsContent value="js" className="h-full m-0">
                <CodeMirror
                  value={code.js}
                  height="100%"
                  theme={oneDark}
                  extensions={[javascript()]}
                  onChange={(value) => setCode(prev => ({ ...prev, js: value }))}
                  className="h-full text-sm"
                  data-testid="js-editor"
                />
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Preview Panel */}
        <div className={`flex flex-col ${fullscreen ? "w-full" : "w-1/2"}`}>
          <div className="glass border-b border-[#27272a] px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-gray-400" />
              <span className="text-sm text-gray-400">{t("editor.preview")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={refreshPreview}
                className="text-gray-400 hover:text-white h-8 w-8 p-0"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFullscreen(!fullscreen)}
                className="text-gray-400 hover:text-white h-8 w-8 p-0"
                data-testid="fullscreen-preview-btn"
              >
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Browser Frame */}
          <div className="flex-1 p-4 bg-[#0a0a0a]">
            <div className="h-full rounded-xl overflow-hidden border border-[#27272a] flex flex-col">
              {/* Browser Header */}
              <div className="bg-[#1e1e24] px-4 py-2 flex items-center gap-3">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                </div>
                <div className="flex-1 bg-[#121217] rounded-md px-4 py-1 text-gray-500 text-sm truncate">
                  localhost:3000/{project?.name?.toLowerCase().replace(/\s+/g, '-')}
                </div>
              </div>

              {/* Preview iframe */}
              <div className="flex-1 bg-white">
                <iframe
                  ref={iframeRef}
                  srcDoc={getPreviewContent()}
                  className="w-full h-full border-0"
                  title="Preview"
                  sandbox="allow-scripts"
                  data-testid="preview-iframe"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

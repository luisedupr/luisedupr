import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Image, Download, Loader2, ArrowLeft, Wand2, 
  RefreshCw, LogOut, Sparkles
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ImageGeneratorPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [history, setHistory] = useState([]);

  const generateImage = async () => {
    if (!prompt.trim()) {
      toast.error("Please enter a description");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch(`${API}/images/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ prompt })
      });

      if (res.ok) {
        const data = await res.json();
        setGeneratedImage(data.image_base64);
        setHistory(prev => [{ prompt, image: data.image_base64 }, ...prev.slice(0, 9)]);
        toast.success(t("imageGen.generated"));
      } else {
        const error = await res.json();
        throw new Error(error.detail || "Error generating image");
      }
    } catch (e) {
      toast.error(e.message || t("imageGen.error"));
    } finally {
      setGenerating(false);
    }
  };

  const downloadImage = () => {
    if (!generatedImage) return;
    
    const link = document.createElement("a");
    link.href = `data:image/png;base64,${generatedImage}`;
    link.download = `robotica-ai-${Date.now()}.png`;
    link.click();
    toast.success("Image downloaded");
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="image-generator-page">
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

        <nav className="flex-1 p-4">
          <Link to="/dashboard">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-gray-300 hover:text-white hover:bg-[#1e1e24] mb-2">
              <ArrowLeft className="w-5 h-5" />
              {t("chat.dashboard")}
            </Button>
          </Link>

          <div className="mt-6">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 px-3">
              Recent
            </h3>
            <div className="space-y-2">
              {history.map((item, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setPrompt(item.prompt);
                    setGeneratedImage(item.image);
                  }}
                  className="w-full p-2 rounded-lg text-left text-sm text-gray-400 hover:text-white hover:bg-[#1e1e24] transition-colors truncate"
                >
                  {item.prompt.slice(0, 30)}...
                </button>
              ))}
            </div>
          </div>
        </nav>

        <div className="p-4 border-t border-[#27272a]">
          <LanguageSwitcher variant="compact" />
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
          >
            <LogOut className="w-4 h-4" />
            {t("dashboard.logout")}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8 min-h-screen">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white font-['Outfit']">
                  {t("imageGen.title")}
                </h1>
                <p className="text-gray-400">Powered by GPT Image 1</p>
              </div>
            </div>

            {/* Input Area */}
            <div className="glass rounded-2xl p-6 mb-8">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={t("imageGen.promptPlaceholder")}
                className="bg-[#1e1e24] border-[#27272a] text-white placeholder:text-gray-500 min-h-[120px] resize-none mb-4"
                data-testid="image-prompt-input"
              />
              <div className="flex gap-3">
                <Button
                  onClick={generateImage}
                  disabled={generating || !prompt.trim()}
                  className="btn-primary flex-1"
                  data-testid="generate-image-btn"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {t("imageGen.generating")}
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-5 h-5 mr-2" />
                      {t("imageGen.generate")}
                    </>
                  )}
                </Button>
                {generatedImage && (
                  <Button
                    onClick={() => {
                      setPrompt("");
                      setGeneratedImage(null);
                    }}
                    variant="outline"
                    className="btn-secondary"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </Button>
                )}
              </div>
            </div>

            {/* Generated Image Display */}
            {generating && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass rounded-2xl p-12 flex flex-col items-center justify-center"
              >
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-600/20 flex items-center justify-center mb-6 animate-pulse">
                  <Image className="w-10 h-10 text-purple-400" />
                </div>
                <p className="text-gray-400 mb-4">Creating your image...</p>
                <div className="flex gap-2">
                  <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                  <div className="w-2 h-2 rounded-full bg-purple-500 typing-dot"></div>
                </div>
              </motion.div>
            )}

            {generatedImage && !generating && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="glass rounded-2xl overflow-hidden"
              >
                <div className="relative group">
                  <img
                    src={`data:image/png;base64,${generatedImage}`}
                    alt="Generated"
                    className="w-full h-auto"
                    data-testid="generated-image"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                    <Button
                      onClick={downloadImage}
                      className="btn-primary"
                      data-testid="download-image-btn"
                    >
                      <Download className="w-5 h-5 mr-2" />
                      {t("imageGen.download")}
                    </Button>
                  </div>
                </div>
                <div className="p-4 border-t border-[#27272a]">
                  <p className="text-gray-400 text-sm">
                    <span className="text-gray-500">Prompt:</span> {prompt}
                  </p>
                </div>
              </motion.div>
            )}

            {!generatedImage && !generating && (
              <div className="glass rounded-2xl p-12 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/10 to-purple-600/10 flex items-center justify-center mb-6">
                  <Image className="w-10 h-10 text-gray-600" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2 font-['Outfit']">
                  Create Amazing Images
                </h3>
                <p className="text-gray-400 max-w-md">
                  Describe the image you want to create and our AI will generate it for you using GPT Image 1.
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}

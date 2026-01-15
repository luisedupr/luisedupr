import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { 
  Cpu, Image, Video, Box, Volume2, Download, Loader2, ArrowLeft, Wand2, 
  RefreshCw, LogOut, Sparkles, Play, Pause, Square
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Label } from "../components/ui/label";
import { Slider } from "../components/ui/slider";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { useAuth } from "../App";
import { toast } from "sonner";
import { motion } from "framer-motion";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function StudioPage() {
  const { t } = useTranslation();
  const { user, token, logout } = useAuth();
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  
  // Image state
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  
  // Video state
  const [videoPrompt, setVideoPrompt] = useState("");
  const [videoDuration, setVideoDuration] = useState("4");
  const [videoSize, setVideoSize] = useState("1280x720");
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState(null);
  const [videoProgress, setVideoProgress] = useState(0);
  
  // 3D state
  const [model3dPrompt, setModel3dPrompt] = useState("");
  const [generating3d, setGenerating3d] = useState(false);
  const [generated3d, setGenerated3d] = useState(null);

  // Audio state
  const [audioText, setAudioText] = useState("");
  const [audioVoice, setAudioVoice] = useState("alloy");
  const [audioModel, setAudioModel] = useState("tts-1");
  const [audioSpeed, setAudioSpeed] = useState([1.0]);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [generatedAudio, setGeneratedAudio] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voices, setVoices] = useState([]);

  // Fetch available voices
  useEffect(() => {
    fetch(`${API}/audio/voices`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setVoices(data.voices || []))
      .catch(() => {});
  }, [token]);

  // Generate Image
  const generateImage = async () => {
    if (!imagePrompt.trim()) return;
    setGeneratingImage(true);
    try {
      const res = await fetch(`${API}/images/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: imagePrompt })
      });
      if (res.ok) {
        const data = await res.json();
        setGeneratedImage(data.image_base64);
        toast.success(t("imageGen.generated"));
      } else {
        throw new Error("Error generating image");
      }
    } catch (e) {
      toast.error(t("imageGen.error"));
    } finally {
      setGeneratingImage(false);
    }
  };

  // Generate Video with progress simulation
  const generateVideo = async () => {
    if (!videoPrompt.trim()) return;
    setGeneratingVideo(true);
    setGeneratedVideo(null);
    setVideoProgress(0);
    
    // Simulate progress (video gen takes 2-5 min)
    const progressInterval = setInterval(() => {
      setVideoProgress(prev => Math.min(prev + 1, 95));
    }, 3000);
    
    try {
      const res = await fetch(`${API}/videos/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ 
          prompt: videoPrompt,
          duration: parseInt(videoDuration),
          size: videoSize
        })
      });
      if (res.ok) {
        const data = await res.json();
        setGeneratedVideo(data.video_base64);
        setVideoProgress(100);
        toast.success(t("videoGen.generated"));
      } else {
        throw new Error("Error generating video");
      }
    } catch (e) {
      toast.error(t("videoGen.error"));
    } finally {
      clearInterval(progressInterval);
      setGeneratingVideo(false);
    }
  };

  // Generate 3D
  const generate3d = async () => {
    if (!model3dPrompt.trim()) return;
    setGenerating3d(true);
    try {
      const res = await fetch(`${API}/models3d/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: model3dPrompt, format: "glb" })
      });
      if (res.ok) {
        const data = await res.json();
        setGenerated3d(data);
        toast.success(data.status === "placeholder" ? t("model3d.previewReady") : t("model3d.generated"));
      } else {
        throw new Error(t("model3d.error"));
      }
    } catch (e) {
      toast.error(t("model3d.error"));
    } finally {
      setGenerating3d(false);
    }
  };

  // Generate Audio
  const generateAudio = async () => {
    if (!audioText.trim()) return;
    if (audioText.length > 4096) {
      toast.error(t("audioGen.textTooLong"));
      return;
    }
    setGeneratingAudio(true);
    try {
      const res = await fetch(`${API}/audio/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ 
          text: audioText,
          voice: audioVoice,
          model: audioModel,
          speed: audioSpeed[0]
        })
      });
      if (res.ok) {
        const data = await res.json();
        setGeneratedAudio(data.audio_base64);
        toast.success(t("audioGen.generated"));
      } else {
        throw new Error(t("audioGen.error"));
      }
    } catch (e) {
      toast.error(t("audioGen.error"));
    } finally {
      setGeneratingAudio(false);
    }
  };

  // Audio playback controls
  const togglePlayAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  // Download functions
  const downloadImage = () => {
    if (!generatedImage) return;
    const link = document.createElement("a");
    link.href = `data:image/png;base64,${generatedImage}`;
    link.download = `robotica-image-${Date.now()}.png`;
    link.click();
  };

  const downloadVideo = () => {
    if (!generatedVideo) return;
    const link = document.createElement("a");
    link.href = `data:video/mp4;base64,${generatedVideo}`;
    link.download = `robotica-video-${Date.now()}.mp4`;
    link.click();
  };

  const downloadAudio = () => {
    if (!generatedAudio) return;
    const link = document.createElement("a");
    link.href = `data:audio/mp3;base64,${generatedAudio}`;
    link.download = `robotica-audio-${Date.now()}.mp3`;
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="studio-page">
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
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-4 mb-8">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-500 via-purple-500 to-blue-500 flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white font-['Outfit']">{t("studio.title")}</h1>
                <p className="text-gray-400">{t("studio.subtitle")}</p>
              </div>
            </div>

            <Tabs defaultValue="images" className="w-full">
              <TabsList className="glass border border-[#27272a] p-1 mb-8">
                <TabsTrigger value="images" className="data-[state=active]:bg-pink-500/20 data-[state=active]:text-pink-400 px-4 py-3">
                  <Image className="w-4 h-4 mr-2" />{t("studio.images")}
                </TabsTrigger>
                <TabsTrigger value="videos" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-400 px-4 py-3">
                  <Video className="w-4 h-4 mr-2" />{t("studio.videos")}
                </TabsTrigger>
                <TabsTrigger value="audio" className="data-[state=active]:bg-green-500/20 data-[state=active]:text-green-400 px-4 py-3">
                  <Volume2 className="w-4 h-4 mr-2" />Audio
                </TabsTrigger>
                <TabsTrigger value="3d" className="data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-400 px-4 py-3">
                  <Box className="w-4 h-4 mr-2" />{t("studio.models3d")}
                </TabsTrigger>
              </TabsList>

              {/* Images Tab */}
              <TabsContent value="images">
                <div className="glass rounded-2xl p-6 mb-6">
                  <Label className="text-gray-300 mb-2 block">{t("imageGen.promptPlaceholder")}</Label>
                  <Textarea value={imagePrompt} onChange={(e) => setImagePrompt(e.target.value)} placeholder="A futuristic city at sunset with flying cars..." className="bg-[#1e1e24] border-[#27272a] text-white min-h-[100px] resize-none mb-4" data-testid="image-prompt" />
                  <Button onClick={generateImage} disabled={generatingImage || !imagePrompt.trim()} className="btn-primary w-full">
                    {generatingImage ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />{t("imageGen.generating")}</> : <><Wand2 className="w-5 h-5 mr-2" />{t("imageGen.generate")}</>}
                  </Button>
                </div>
                {generatedImage && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl overflow-hidden">
                    <div className="relative group">
                      <img src={`data:image/png;base64,${generatedImage}`} alt="Generated" className="w-full h-auto" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button onClick={downloadImage} className="btn-primary"><Download className="w-5 h-5 mr-2" />{t("imageGen.download")}</Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              {/* Videos Tab */}
              <TabsContent value="videos">
                <div className="glass rounded-2xl p-6 mb-6">
                  <Label className="text-gray-300 mb-2 block">{t("videoGen.promptPlaceholder")}</Label>
                  <Textarea value={videoPrompt} onChange={(e) => setVideoPrompt(e.target.value)} placeholder="A cat playing piano in a jazz club..." className="bg-[#1e1e24] border-[#27272a] text-white min-h-[100px] resize-none mb-4" data-testid="video-prompt" />
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label className="text-gray-400 text-sm mb-2 block">{t("videoGen.duration")}</Label>
                      <Select value={videoDuration} onValueChange={setVideoDuration}>
                        <SelectTrigger className="bg-[#1e1e24] border-[#27272a] text-white"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1e1e24] border-[#27272a]">
                          <SelectItem value="4" className="text-white">4 {t("videoGen.seconds")}</SelectItem>
                          <SelectItem value="8" className="text-white">8 {t("videoGen.seconds")}</SelectItem>
                          <SelectItem value="12" className="text-white">12 {t("videoGen.seconds")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-gray-400 text-sm mb-2 block">{t("videoGen.size")}</Label>
                      <Select value={videoSize} onValueChange={setVideoSize}>
                        <SelectTrigger className="bg-[#1e1e24] border-[#27272a] text-white"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1e1e24] border-[#27272a]">
                          <SelectItem value="1280x720" className="text-white">1280x720 (HD)</SelectItem>
                          <SelectItem value="1792x1024" className="text-white">1792x1024 (Wide)</SelectItem>
                          <SelectItem value="1024x1792" className="text-white">1024x1792 (Portrait)</SelectItem>
                          <SelectItem value="1024x1024" className="text-white">1024x1024 (Square)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button onClick={generateVideo} disabled={generatingVideo || !videoPrompt.trim()} className="btn-primary w-full">
                    {generatingVideo ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />{t("videoGen.generating")}</> : <><Wand2 className="w-5 h-5 mr-2" />{t("videoGen.generate")}</>}
                  </Button>
                </div>
                {generatingVideo && (
                  <div className="glass rounded-2xl p-6 mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-400 text-sm">Generating video...</span>
                      <span className="text-purple-400 font-mono">{videoProgress}%</span>
                    </div>
                    <div className="h-2 bg-[#1e1e24] rounded-full overflow-hidden">
                      <div className="h-full bg-purple-500 transition-all duration-300" style={{ width: `${videoProgress}%` }}></div>
                    </div>
                    <p className="text-gray-500 text-xs mt-2 text-center">This may take 2-5 minutes. Please wait...</p>
                  </div>
                )}
                {generatedVideo && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl overflow-hidden">
                    <video ref={videoRef} src={`data:video/mp4;base64,${generatedVideo}`} controls className="w-full h-auto" />
                    <div className="p-4 border-t border-[#27272a] flex justify-end">
                      <Button onClick={downloadVideo} className="btn-primary"><Download className="w-5 h-5 mr-2" />{t("videoGen.download")}</Button>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              {/* Audio Tab */}
              <TabsContent value="audio">
                <div className="glass rounded-2xl p-6 mb-6">
                  <Label className="text-gray-300 mb-2 block">Enter text to convert to speech (max 4096 characters)</Label>
                  <Textarea value={audioText} onChange={(e) => setAudioText(e.target.value)} placeholder="Enter text to convert to speech..." className="bg-[#1e1e24] border-[#27272a] text-white min-h-[120px] resize-none mb-4" data-testid="audio-text" maxLength={4096} />
                  <p className="text-right text-gray-500 text-xs mb-4">{audioText.length}/4096</p>
                  
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div>
                      <Label className="text-gray-400 text-sm mb-2 block">Voice</Label>
                      <Select value={audioVoice} onValueChange={setAudioVoice}>
                        <SelectTrigger className="bg-[#1e1e24] border-[#27272a] text-white"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1e1e24] border-[#27272a]">
                          {(voices.length > 0 ? voices : [
                            { id: "alloy", name: "Alloy" },
                            { id: "nova", name: "Nova" },
                            { id: "shimmer", name: "Shimmer" },
                            { id: "echo", name: "Echo" },
                            { id: "fable", name: "Fable" },
                            { id: "onyx", name: "Onyx" }
                          ]).map(v => (
                            <SelectItem key={v.id} value={v.id} className="text-white">{v.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-gray-400 text-sm mb-2 block">Quality</Label>
                      <Select value={audioModel} onValueChange={setAudioModel}>
                        <SelectTrigger className="bg-[#1e1e24] border-[#27272a] text-white"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1e1e24] border-[#27272a]">
                          <SelectItem value="tts-1" className="text-white">Standard (Fast)</SelectItem>
                          <SelectItem value="tts-1-hd" className="text-white">HD Quality</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-gray-400 text-sm mb-2 block">Speed: {audioSpeed[0]}x</Label>
                      <Slider value={audioSpeed} onValueChange={setAudioSpeed} min={0.25} max={4} step={0.25} className="mt-3" />
                    </div>
                  </div>
                  
                  <Button onClick={generateAudio} disabled={generatingAudio || !audioText.trim()} className="btn-primary w-full">
                    {generatingAudio ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Generating...</> : <><Wand2 className="w-5 h-5 mr-2" />Generate Audio</>}
                  </Button>
                </div>
                
                {generatedAudio && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-6">
                    <audio ref={audioRef} src={`data:audio/mp3;base64,${generatedAudio}`} onEnded={() => setIsPlaying(false)} className="hidden" />
                    <div className="flex items-center justify-center gap-4 mb-4">
                      <Button onClick={togglePlayAudio} className={`w-16 h-16 rounded-full ${isPlaying ? 'bg-red-500' : 'bg-green-500'}`}>
                        {isPlaying ? <Square className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
                      </Button>
                    </div>
                    <div className="flex justify-center">
                      <Button onClick={downloadAudio} variant="outline" className="btn-secondary">
                        <Download className="w-5 h-5 mr-2" />Download MP3
                      </Button>
                    </div>
                  </motion.div>
                )}
              </TabsContent>

              {/* 3D Tab */}
              <TabsContent value="3d">
                <div className="glass rounded-2xl p-6 mb-6">
                  <Label className="text-gray-300 mb-2 block">{t("model3d.promptPlaceholder")}</Label>
                  <Textarea value={model3dPrompt} onChange={(e) => setModel3dPrompt(e.target.value)} placeholder="A medieval castle with towers and a moat..." className="bg-[#1e1e24] border-[#27272a] text-white min-h-[100px] resize-none mb-4" data-testid="3d-prompt" />
                  <Button onClick={generate3d} disabled={generating3d || !model3dPrompt.trim()} className="btn-primary w-full">
                    {generating3d ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />{t("model3d.generating")}</> : <><Wand2 className="w-5 h-5 mr-2" />{t("model3d.generate")}</>}
                  </Button>
                </div>
                {generated3d && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-8 text-center">
                    <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center mx-auto mb-6">
                      <Box className="w-16 h-16 text-blue-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-white mb-2">
                      {generated3d.status === "placeholder" ? "3D Preview Ready" : "3D Model Generated!"}
                    </h3>
                    <p className="text-gray-400 mb-4">"{generated3d.prompt}"</p>
                    {generated3d.status === "placeholder" ? (
                      <p className="text-sm text-yellow-400">Add FAL_API_KEY to enable full 3D generation with fal.ai</p>
                    ) : generated3d.model_url && (
                      <Button onClick={() => window.open(generated3d.model_url, '_blank')} className="btn-primary">
                        <Download className="w-5 h-5 mr-2" />Download 3D Model
                      </Button>
                    )}
                  </motion.div>
                )}
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

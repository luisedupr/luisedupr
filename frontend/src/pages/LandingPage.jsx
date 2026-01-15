import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bot, Code, Gamepad2, Globe, Sparkles, ArrowRight, Zap, Shield, Cpu, Users, CreditCard, HelpCircle, Download, Smartphone } from "lucide-react";
import { Button } from "../components/ui/button";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";

export default function LandingPage({ user }) {
  const { t } = useTranslation();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // Check if iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    setIsIOS(isIOSDevice);

    // Listen for install prompt (Android/Desktop)
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowInstallModal(true);
      return;
    }

    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setInstallPrompt(null);
    } else {
      // Show instructions modal for other browsers
      setShowInstallModal(true);
    }
  };

  const features = [
    { icon: Bot, ...t("landing.features.chat", { returnObjects: true }) },
    { icon: Globe, ...t("landing.features.websites", { returnObjects: true }) },
    { icon: Code, ...t("landing.features.apps", { returnObjects: true }) },
    { icon: Gamepad2, ...t("landing.features.games", { returnObjects: true }) }
  ];

  const stats = [
    { value: "GPT-5.2", label: t("landing.modelLabel") },
    { value: "∞", label: t("landing.possibilities") },
    { value: "24/7", label: t("landing.available") }
  ];

  return (
    <div className="min-h-screen bg-[#050505] overflow-hidden">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white font-['Outfit']">Robotica-AI</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/explore">
              <Button variant="ghost" className="text-gray-300 hover:text-white hidden md:flex" data-testid="explore-link">
                <Users className="w-4 h-4 mr-2" />
                Explore
              </Button>
            </Link>
            <Link to="/pricing">
              <Button variant="ghost" className="text-gray-300 hover:text-white hidden md:flex" data-testid="pricing-link">
                <CreditCard className="w-4 h-4 mr-2" />
                Pricing
              </Button>
            </Link>
            <Link to="/support">
              <Button variant="ghost" className="text-gray-300 hover:text-white hidden md:flex" data-testid="support-link">
                <HelpCircle className="w-4 h-4 mr-2" />
                Support
              </Button>
            </Link>
            {!isInstalled && (
              <Button 
                variant="ghost" 
                className="text-green-400 hover:text-green-300 hover:bg-green-500/10"
                onClick={handleInstallClick}
                data-testid="install-app-btn"
              >
                <Download className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">{t("landing.installApp") || "Install App"}</span>
                <span className="sm:hidden">App</span>
              </Button>
            )}
            <LanguageSwitcher variant="compact" />
            {user ? (
              <Link to="/dashboard">
                <Button className="btn-primary rounded-full px-6" data-testid="go-to-dashboard-btn">
                  {t("landing.goToDashboard")}
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <Link to="/auth">
                <Button className="btn-primary rounded-full px-6" data-testid="get-started-btn">
                  {t("landing.getStarted")}
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6">
        <div className="absolute inset-0 hero-glow"></div>
        <div className="max-w-7xl mx-auto relative">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-4xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass mb-8">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span className="text-sm text-purple-300">{t("landing.poweredBy")}</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white mb-6 font-['Outfit'] leading-tight">
              {t("landing.heroTitle")}
              <span className="block bg-gradient-to-r from-purple-400 via-purple-500 to-purple-600 bg-clip-text text-transparent">
                {t("landing.heroTitleHighlight")}
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
              {t("landing.heroDescription")}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/auth">
                <Button className="btn-primary rounded-full px-8 py-6 text-lg" data-testid="hero-cta-btn">
                  <Zap className="mr-2 w-5 h-5" />
                  {t("landing.startCreating")}
                </Button>
              </Link>
              {!isInstalled && (
                <Button 
                  onClick={handleInstallClick}
                  className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-full px-8 py-6 text-lg"
                  data-testid="hero-install-btn"
                >
                  <Smartphone className="mr-2 w-5 h-5" />
                  {t("landing.downloadApp") || "Download App"}
                </Button>
              )}
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex justify-center gap-12 mt-20"
          >
            {stats.map((stat, i) => (
              <div key={i} className="text-center">
                <div className="text-3xl sm:text-4xl font-bold text-white font-['Outfit']">{stat.value}</div>
                <div className="text-sm text-gray-500 mt-1">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Download App Section with Instructions */}
      {!isInstalled && (
        <section className="py-16 px-6" id="install-app">
          <div className="max-w-5xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-10"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 font-['Outfit']">
                📱 {t("landing.downloadAppTitle") || "Download Robotica-AI"}
              </h2>
              <p className="text-gray-400 max-w-2xl mx-auto">
                {t("landing.downloadAppDesc") || "Install our app for quick access from your home screen. Works offline and loads instantly!"}
              </p>
              <div className="flex items-center justify-center gap-4 mt-4 text-sm">
                <span className="text-green-400">✓ {t("landing.freeInstall") || "Free"}</span>
                <span className="text-gray-600">•</span>
                <span className="text-green-400">✓ {t("landing.noAppStore") || "No App Store needed"}</span>
                <span className="text-gray-600">•</span>
                <span className="text-green-400">✓ {t("landing.worksOffline") || "Works offline"}</span>
              </div>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Android / Chrome Instructions */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                className="glass rounded-2xl p-6 border border-green-500/30 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/10 rounded-full blur-2xl" />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
                      <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.523 2.047a.5.5 0 0 0-.886-.31l-1.97 2.477a8.5 8.5 0 0 0-5.334 0L7.363 1.737a.5.5 0 0 0-.886.31L6.5 3.5l-.024.09A8.5 8.5 0 0 0 3.5 11.5v1a8.5 8.5 0 0 0 17 0v-1a8.5 8.5 0 0 0-2.976-7.91L17.5 3.5l.023-.09zM8.5 11a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm7 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">Android / Chrome</h3>
                      <p className="text-gray-400 text-sm">Google Chrome browser</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">1</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.androidStep1Title") || "Open in Chrome"}</p>
                        <p className="text-sm text-gray-400">{t("landing.androidStep1Desc") || "Make sure you're using Google Chrome"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">2</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.androidStep2Title") || "Tap menu ⋮"}</p>
                        <p className="text-sm text-gray-400">{t("landing.androidStep2Desc") || "Three dots in the top right corner"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">3</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.androidStep3Title") || "\"Install app\" or \"Add to Home\""}</p>
                        <p className="text-sm text-gray-400">{t("landing.androidStep3Desc") || "Select this option from the menu"}</p>
                      </div>
                    </div>
                  </div>

                  <Button 
                    onClick={handleInstallClick}
                    className="w-full mt-6 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                  >
                    <Download className="mr-2 w-4 h-4" />
                    {t("landing.installNow") || "Install Now"}
                  </Button>
                </div>
              </motion.div>

              {/* iOS / Safari Instructions */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                className="glass rounded-2xl p-6 border border-blue-500/30 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl" />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                      <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">iPhone / iPad</h3>
                      <p className="text-gray-400 text-sm">Safari browser</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">1</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.iosStep1Title") || "Open in Safari"}</p>
                        <p className="text-sm text-gray-400">{t("landing.iosStep1Desc") || "Must be Safari, not Chrome or other apps"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">2</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.iosStep2Title") || "Tap Share ↑"}</p>
                        <p className="text-sm text-gray-400">{t("landing.iosStep2Desc") || "The icon with arrow pointing up in Safari"}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">3</span>
                      <div>
                        <p className="font-medium text-white">{t("landing.iosStep3Title") || "\"Add to Home Screen\""}</p>
                        <p className="text-sm text-gray-400">{t("landing.iosStep3Desc") || "Scroll down and select this option"}</p>
                      </div>
                    </div>
                  </div>

                  <Button 
                    onClick={handleInstallClick}
                    className="w-full mt-6 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white"
                  >
                    <Download className="mr-2 w-4 h-4" />
                    {t("landing.viewInstructions") || "View Instructions"}
                  </Button>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      )}

      {/* Features Grid */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4 font-['Outfit']">
              {t("landing.featuresTitle")}
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              {t("landing.featuresSubtitle")}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass rounded-2xl p-8 hover:border-purple-500/30 transition-colors duration-300"
                data-testid={`feature-card-${i}`}
              >
                <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center mb-6">
                  <feature.icon className="w-7 h-7 text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-3 font-['Outfit']">{feature.title}</h3>
                <p className="text-gray-400 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass rounded-3xl p-12 text-center relative overflow-hidden"
        >
          <div className="absolute inset-0 hero-glow opacity-50"></div>
          <div className="relative">
            <Shield className="w-12 h-12 text-purple-400 mx-auto mb-6" />
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4 font-['Outfit']">
              {t("landing.ctaTitle")}
            </h2>
            <p className="text-gray-400 mb-8 max-w-xl mx-auto">
              {t("landing.ctaDescription")}
            </p>
            <Link to="/auth">
              <Button className="btn-primary rounded-full px-10 py-6 text-lg" data-testid="cta-signup-btn">
                {t("landing.createFreeAccount")}
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#27272a] py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-6 h-6 text-purple-500" />
            <span className="font-semibold text-white">Robotica-AI</span>
          </div>
          <p className="text-gray-500 text-sm">
            {t("landing.footer")}
          </p>
        </div>
      </footer>

      {/* Install Instructions Modal */}
      {showInstallModal && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowInstallModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass rounded-2xl p-6 md:p-8 max-w-md w-full border border-green-500/30"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
                <Smartphone className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white">
                {isIOS ? "Instalar en iPhone/iPad" : "Instalar Robotica-AI"}
              </h3>
            </div>

            {isIOS ? (
              <div className="space-y-4 text-gray-300">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">1</span>
                  <div>
                    <p className="font-medium text-white">Abre en Safari</p>
                    <p className="text-sm text-gray-400">Esta página debe estar abierta en Safari (no Chrome ni otras apps)</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">2</span>
                  <div>
                    <p className="font-medium text-white">Toca "Compartir"</p>
                    <p className="text-sm text-gray-400">El ícono con la flecha hacia arriba ↑ en la barra de Safari</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">3</span>
                  <div>
                    <p className="font-medium text-white">"Añadir a pantalla de inicio"</p>
                    <p className="text-sm text-gray-400">Desplázate y selecciona esta opción</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">4</span>
                  <div>
                    <p className="font-medium text-white">Toca "Añadir"</p>
                    <p className="text-sm text-gray-400">¡Listo! La app aparecerá en tu pantalla de inicio</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-gray-300">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">1</span>
                  <div>
                    <p className="font-medium text-white">Abre en Chrome</p>
                    <p className="text-sm text-gray-400">Asegúrate de usar Google Chrome</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">2</span>
                  <div>
                    <p className="font-medium text-white">Menú de Chrome (⋮)</p>
                    <p className="text-sm text-gray-400">Toca los tres puntos en la esquina superior</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm flex-shrink-0 font-bold">3</span>
                  <div>
                    <p className="font-medium text-white">"Instalar aplicación" o "Añadir a inicio"</p>
                    <p className="text-sm text-gray-400">Selecciona esta opción del menú</p>
                  </div>
                </div>
              </div>
            )}

            <Button 
              onClick={() => setShowInstallModal(false)}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white mt-6"
            >
              Entendido
            </Button>
          </motion.div>
        </div>
      )}
    </div>
  );
}

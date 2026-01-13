import { Link } from "react-router-dom";
import { Bot, Code, Gamepad2, Globe, Sparkles, ArrowRight, Zap, Shield, Cpu } from "lucide-react";
import { Button } from "../components/ui/button";
import { motion } from "framer-motion";

const features = [
  {
    icon: Bot,
    title: "Chat Inteligente",
    description: "Conversa con nuestra IA avanzada. Resuelve dudas, genera ideas y obtén ayuda instantánea."
  },
  {
    icon: Globe,
    title: "Crea Sitios Web",
    description: "Genera páginas web completas con HTML, CSS y JavaScript. Vista previa en tiempo real."
  },
  {
    icon: Code,
    title: "Desarrolla Apps",
    description: "Construye aplicaciones web interactivas con código limpio y profesional."
  },
  {
    icon: Gamepad2,
    title: "Diseña Juegos",
    description: "Crea juegos con Canvas y JavaScript. Desde simples hasta complejos."
  }
];

const stats = [
  { value: "GPT-5.2", label: "Modelo IA" },
  { value: "∞", label: "Posibilidades" },
  { value: "24/7", label: "Disponible" }
];

export default function LandingPage({ user }) {
  return (
    <div className="min-h-screen bg-[#050505] overflow-hidden">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white font-['Outfit']">Robotica AI</span>
          </Link>
          <div className="flex items-center gap-4">
            {user ? (
              <Link to="/dashboard">
                <Button className="btn-primary rounded-full px-6" data-testid="go-to-dashboard-btn">
                  Ir al Dashboard
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <Link to="/auth">
                <Button className="btn-primary rounded-full px-6" data-testid="get-started-btn">
                  Comenzar Gratis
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
              <span className="text-sm text-purple-300">Potenciado por GPT-5.2</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white mb-6 font-['Outfit'] leading-tight">
              El Futuro de la
              <span className="block bg-gradient-to-r from-purple-400 via-purple-500 to-purple-600 bg-clip-text text-transparent">
                Creación con IA
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
              Genera sitios web, aplicaciones y juegos con inteligencia artificial. 
              Solo describe lo que quieres crear y Robotica AI lo construye por ti.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/auth">
                <Button className="btn-primary rounded-full px-8 py-6 text-lg" data-testid="hero-cta-btn">
                  <Zap className="mr-2 w-5 h-5" />
                  Empezar a Crear
                </Button>
              </Link>
              <Button variant="outline" className="btn-secondary rounded-full px-8 py-6 text-lg">
                Ver Demo
              </Button>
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
              Todo lo que necesitas para crear
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Una plataforma completa para desarrollar tus ideas con inteligencia artificial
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
              Comienza a crear hoy
            </h2>
            <p className="text-gray-400 mb-8 max-w-xl mx-auto">
              Únete a la revolución de la creación asistida por IA. 
              Sin límites, sin complicaciones.
            </p>
            <Link to="/auth">
              <Button className="btn-primary rounded-full px-10 py-6 text-lg" data-testid="cta-signup-btn">
                Crear Cuenta Gratis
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
            <span className="font-semibold text-white">Robotica AI</span>
          </div>
          <p className="text-gray-500 text-sm">
            © 2024 Robotica AI. Todos los derechos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}

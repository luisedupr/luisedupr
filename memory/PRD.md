# Robotica AI - PRD (Product Requirements Document)

## Overview
**App Name:** Robotica AI  
**Created:** December 2024  
**Stack:** FastAPI + React + MongoDB  
**AI Model:** GPT-5.2 via Emergent LLM Key

## Problem Statement
Crear una plataforma de IA similar a ChatGPT que también permita crear páginas web, aplicaciones y juegos con inteligencia artificial.

## User Personas
1. **Desarrolladores** - Quieren generar código rápidamente con ayuda de IA
2. **Diseñadores** - Quieren crear prototipos web sin programar
3. **Estudiantes** - Quieren aprender programación con asistencia de IA
4. **Emprendedores** - Quieren crear MVPs rápidamente

## Core Requirements (Static)
- Chat conversacional con IA (GPT-5.2)
- Generación de código (HTML, CSS, JavaScript)
- Vista previa en tiempo real del código
- Sistema de autenticación (registro/login)
- Historial de conversaciones
- Gestión de proyectos múltiples
- Tipos de proyecto: sitio web, aplicación, juego

## What's Been Implemented ✅
- [x] Landing page con diseño "Electric & Neon"
- [x] Sistema de autenticación (JWT)
- [x] Dashboard con resumen de chats y proyectos
- [x] Chat IA con GPT-5.2 (streaming de respuestas)
- [x] Renderizado de Markdown en respuestas
- [x] CRUD completo de chats
- [x] CRUD completo de proyectos
- [x] Editor de código con CodeMirror
- [x] Vista previa en vivo (iframe)
- [x] Generación de código con IA
- [x] Descarga de proyectos como HTML
- [x] Tema oscuro futurista
- [x] Animaciones con Framer Motion

## Technical Architecture
```
Frontend (React + Tailwind + shadcn/ui)
├── LandingPage.jsx - Marketing page
├── AuthPage.jsx - Login/Register
├── Dashboard.jsx - User hub
├── ChatPage.jsx - AI chat interface
├── ProjectsPage.jsx - Project management
└── CodeEditorPage.jsx - Code editor + preview

Backend (FastAPI + MongoDB)
├── /api/auth/* - Authentication
├── /api/chats/* - Chat management
├── /api/chats/{id}/messages - Chat messages + AI
├── /api/projects/* - Project CRUD
└── /api/projects/{id}/generate - AI code generation
```

## Prioritized Backlog

### P0 (Critical) - DONE
- ✅ Core chat functionality
- ✅ Code generation
- ✅ Authentication

### P1 (High Priority) - Future
- [ ] Streaming responses (real-time character output)
- [ ] Multiple AI model selection
- [ ] Code templates library
- [ ] Export to multiple formats (React, Vue)

### P2 (Medium Priority) - Future
- [ ] Team collaboration
- [ ] Project sharing/publishing
- [ ] Version history
- [ ] API key management (user's own keys)

### P3 (Nice to Have)
- [ ] Custom themes for editor
- [ ] AI image generation
- [ ] Voice input
- [ ] Mobile app

## Next Action Items
1. Consider adding streaming responses for real-time feel
2. Add more code templates for common use cases
3. Implement project sharing functionality
4. Add usage analytics dashboard

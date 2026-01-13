# Robotica AI - PRD (Product Requirements Document)

## Overview
**App Name:** Robotica AI  
**Created:** December 2024  
**Stack:** FastAPI + React + MongoDB  
**AI Models:** GPT-5.2 (chat), GPT Image 1 (images)

## Problem Statement
Create an AI platform similar to ChatGPT that also allows creating websites, applications, and games with artificial intelligence. Support multiple languages.

## User Personas
1. **Developers** - Want to generate code quickly with AI assistance
2. **Designers** - Want to create web prototypes without coding
3. **Students** - Want to learn programming with AI assistance
4. **Entrepreneurs** - Want to create MVPs quickly
5. **International Users** - Need the platform in their native language

## Core Requirements (Static)
- Conversational AI chat (GPT-5.2)
- Code generation (HTML, CSS, JavaScript)
- AI Image generation (GPT Image 1)
- Real-time code preview
- Authentication system (register/login)
- Conversation history
- Multiple project management
- Multi-language support (7 languages)

## What's Been Implemented ✅
### Phase 1 - MVP
- [x] Landing page with "Electric & Neon" design
- [x] Authentication system (JWT)
- [x] Dashboard with chat and project summary
- [x] AI Chat with GPT-5.2
- [x] Markdown rendering in responses
- [x] Full CRUD for chats
- [x] Full CRUD for projects
- [x] Code editor with CodeMirror
- [x] Live preview (iframe)
- [x] AI code generation
- [x] Download projects as HTML
- [x] Dark futuristic theme
- [x] Framer Motion animations

### Phase 2 - Enhancements
- [x] **AI Image Generation** with GPT Image 1
- [x] **Multi-language support** (i18n)
  - English (default)
  - Spanish (Español)
  - French (Français)
  - German (Deutsch)
  - Portuguese (Português)
  - Chinese (中文)
  - Japanese (日本語)
- [x] Language switcher component in all pages
- [x] Image download functionality
- [x] Image generation history (session)

## Technical Architecture
```
Frontend (React + Tailwind + shadcn/ui + i18next)
├── i18n/translations.js - All language strings
├── components/LanguageSwitcher.jsx - Language dropdown
├── pages/
│   ├── LandingPage.jsx - Marketing page
│   ├── AuthPage.jsx - Login/Register
│   ├── Dashboard.jsx - User hub
│   ├── ChatPage.jsx - AI chat interface
│   ├── ProjectsPage.jsx - Project management
│   ├── CodeEditorPage.jsx - Code editor + preview
│   └── ImageGeneratorPage.jsx - AI image generation

Backend (FastAPI + MongoDB)
├── /api/auth/* - Authentication
├── /api/chats/* - Chat management
├── /api/chats/{id}/messages - Chat messages + AI
├── /api/projects/* - Project CRUD
├── /api/projects/{id}/generate - AI code generation
└── /api/images/generate - AI image generation
```

## Supported Languages
| Code | Language | Flag |
|------|----------|------|
| en | English | 🇺🇸 |
| es | Español | 🇪🇸 |
| fr | Français | 🇫🇷 |
| de | Deutsch | 🇩🇪 |
| pt | Português | 🇧🇷 |
| zh | 中文 | 🇨🇳 |
| ja | 日本語 | 🇯🇵 |

## Prioritized Backlog

### P0 (Critical) - DONE ✅
- ✅ Core chat functionality
- ✅ Code generation
- ✅ Authentication
- ✅ Multi-language support
- ✅ Image generation

### P1 (High Priority) - Future
- [ ] Streaming responses (real-time character output)
- [ ] Multiple AI model selection in UI
- [ ] Code templates library
- [ ] Export to multiple formats (React, Vue)
- [ ] More languages (Korean, Arabic, Hindi)

### P2 (Medium Priority) - Future
- [ ] Team collaboration
- [ ] Project sharing/publishing
- [ ] Version history
- [ ] API key management (user's own keys)
- [ ] Image editing/variations

### P3 (Nice to Have)
- [ ] Custom themes for editor
- [ ] Voice input
- [ ] Mobile app
- [ ] Video generation (Sora)

## Next Action Items
1. Add streaming responses for real-time chat feel
2. Implement code templates library
3. Add project sharing functionality
4. Consider adding more AI models (Claude, Gemini)
5. Add Korean and Arabic language support

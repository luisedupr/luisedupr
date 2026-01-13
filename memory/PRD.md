# Robotica AI - PRD (Product Requirements Document)

## Overview
**App Name:** Robotica AI  
**Created:** December 2024  
**Stack:** FastAPI + React + MongoDB  
**AI Models:** GPT-5.2 (chat), GPT Image 1 (images), Sora 2 (videos)

## Problem Statement
Create a comprehensive AI creation platform similar to ChatGPT that also allows creating websites, applications, games, images, videos, and 3D models with artificial intelligence. Support for all major world languages.

## User Personas
1. **Developers** - Generate code quickly with AI assistance
2. **Designers** - Create prototypes, images, videos without coding
3. **Students** - Learn programming with AI assistance
4. **Entrepreneurs** - Create MVPs rapidly
5. **Content Creators** - Generate images and videos for content
6. **International Users** - Use platform in their native language

## Core Features Implemented ✅

### AI Chat (GPT-5.2)
- Real-time conversations with GPT-5.2
- Markdown rendering in responses
- Conversation history persistence
- Multiple chat sessions

### Code Generation
- HTML, CSS, JavaScript generation
- Live code preview (iframe)
- Project management (CRUD)
- Download projects as HTML files

### AI Image Generation (GPT Image 1)
- Text-to-image generation
- High-quality image output
- Download generated images

### AI Video Generation (Sora 2)
- Text-to-video generation
- Multiple durations (4, 8, 12 seconds)
- Multiple sizes (HD, Wide, Portrait, Square)
- Download generated videos

### 3D Model Generation (Placeholder)
- UI ready for 3D generation
- Requires external API integration (Meshy AI, fal.ai)

### Code Templates Library
- 5 pre-built templates:
  - Landing Page
  - Todo App
  - Snake Game
  - Card Component
  - Portfolio Template
- One-click template usage
- Creates new project with template code

### Multi-Language Support (12 Languages)
| Code | Language | Flag |
|------|----------|------|
| en | English | 🇺🇸 |
| es | Español | 🇪🇸 |
| fr | Français | 🇫🇷 |
| de | Deutsch | 🇩🇪 |
| pt | Português | 🇧🇷 |
| it | Italiano | 🇮🇹 |
| ru | Русский | 🇷🇺 |
| zh | 中文 | 🇨🇳 |
| ja | 日本語 | 🇯🇵 |
| ko | 한국어 | 🇰🇷 |
| ar | العربية | 🇸🇦 |
| hi | हिन्दी | 🇮🇳 |

## Technical Architecture
```
Frontend (React + Tailwind + shadcn/ui + i18next + Framer Motion)
├── i18n/translations.js - 12 language translations
├── components/LanguageSwitcher.jsx - Language dropdown
├── pages/
│   ├── LandingPage.jsx - Marketing page
│   ├── AuthPage.jsx - Login/Register
│   ├── Dashboard.jsx - User hub with quick actions
│   ├── ChatPage.jsx - AI chat interface
│   ├── ProjectsPage.jsx - Project management
│   ├── CodeEditorPage.jsx - Code editor + preview
│   ├── StudioPage.jsx - AI Studio (Images/Videos/3D)
│   └── TemplatesPage.jsx - Code templates library

Backend (FastAPI + MongoDB)
├── /api/auth/* - Authentication (JWT)
├── /api/chats/* - Chat management
├── /api/chats/{id}/messages - Chat messages + AI
├── /api/chats/{id}/stream - Streaming responses
├── /api/projects/* - Project CRUD
├── /api/projects/{id}/generate - AI code generation
├── /api/images/generate - AI image generation
├── /api/videos/generate - AI video generation (Sora 2)
└── /api/templates - Code templates
```

## Pages & Features
1. **Landing Page** - Hero, features grid, CTA, language switcher
2. **Auth Page** - Registration/Login with JWT
3. **Dashboard** - Quick actions: Chat, Website, Game, Studio, Templates
4. **Chat Page** - AI conversation with history
5. **Projects Page** - CRUD with search/filter
6. **Code Editor** - CodeMirror + live preview + AI generation
7. **AI Studio** - Tabs for Images/Videos/3D generation
8. **Templates** - Pre-built code templates with preview

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | User registration |
| POST | /api/auth/login | User login |
| GET | /api/auth/me | Get current user |
| GET/POST/PUT/DELETE | /api/chats/* | Chat CRUD |
| GET/POST | /api/chats/{id}/messages | Chat messages |
| POST | /api/chats/{id}/stream | Streaming chat |
| GET/POST/PUT/DELETE | /api/projects/* | Project CRUD |
| POST | /api/projects/{id}/generate | AI code generation |
| POST | /api/images/generate | AI image generation |
| POST | /api/videos/generate | AI video generation |
| GET | /api/templates | Get all templates |
| GET | /api/templates/{id} | Get template by ID |

## Notes
- **3D Generation**: UI is ready, requires external API (Meshy AI, fal.ai) integration
- **Video Generation**: Takes 2-5 minutes per video
- **Streaming Chat**: Uses Server-Sent Events (SSE)

## Next Action Items
1. Integrate external 3D model generation API (Meshy AI or fal.ai)
2. Add progress indicators for long-running operations
3. Implement streaming chat on frontend
4. Add more code templates
5. Consider adding audio generation (music, voice)

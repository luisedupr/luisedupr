# Robotica AI - PRD (Product Requirements Document)

## Overview
**App Name:** Robotica AI  
**Created:** December 2024  
**Last Updated:** January 15, 2025  
**Stack:** FastAPI + React + MongoDB  
**AI Models:** GPT-5.2 (chat), GPT Image 1 (images), Sora 2 (videos), OpenAI TTS (audio)

## Problem Statement
Create a comprehensive AI creation platform similar to ChatGPT that allows creating websites, applications, games, images, videos, 3D models, and audio with artificial intelligence. Support for all major world languages.

## User Personas
1. **Developers** - Generate code quickly with AI assistance
2. **Designers** - Create prototypes, images, videos without coding
3. **Students** - Learn programming with AI assistance
4. **Entrepreneurs** - Create MVPs rapidly
5. **Content Creators** - Generate images, videos, and audio for content
6. **International Users** - Use platform in their native language

## Core Features Implemented ✅

### Authentication & Security
- JWT-based authentication (email/password)
- **Google OAuth (Emergent Auth)** - Social login with Google ✅ NEW
- **Two-Factor Authentication (MFA/2FA)** - TOTP-based with backup codes ✅ NEW
- Password reset via email (Resend)
- User profile management

### AI Chat (GPT-5.2)
- Real-time conversations with GPT-5.2
- Streaming responses with Server-Sent Events (SSE)
- Markdown rendering in responses
- Conversation history persistence
- Multiple chat sessions with CRUD operations

### Code Generation
- HTML, CSS, JavaScript generation via AI
- Live code preview (iframe)
- Project management (CRUD)
- Download projects as HTML files
- Project types: Website, App, Game

### AI Image Generation (GPT Image 1)
- Text-to-image generation
- High-quality image output
- Download generated images
- Powered by OpenAI GPT Image 1

### AI Video Generation (Sora 2)
- Text-to-video generation
- Multiple durations (4, 8, 12 seconds)
- Multiple sizes (HD, Wide, Portrait, Square)
- Progress indicator for long-running tasks
- Download generated videos

### AI Audio Generation (OpenAI TTS)
- Text-to-speech conversion
- 9 voice options (Alloy, Ash, Coral, Echo, Fable, Nova, Onyx, Sage, Shimmer)
- 2 quality models (Standard, HD)
- Speed control (0.25x to 4x)
- Max 4096 characters per request
- Download as MP3

### 3D Model Generation (Placeholder)
- UI ready for 3D generation
- Backend endpoint ready with fal.ai integration
- Requires FAL_API_KEY to enable full functionality
- Format support: GLB, OBJ, FBX

### Code Templates Library
- 5 pre-built templates:
  - Landing Page (websites)
  - Todo App (apps)
  - Snake Game (games)
  - Card Component (components)
  - Portfolio Template (websites)
- One-click template usage
- Category filtering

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
│   ├── ChatPage.jsx - AI chat interface with streaming
│   ├── ProjectsPage.jsx - Project management
│   ├── CodeEditorPage.jsx - Code editor + preview
│   ├── ImageGeneratorPage.jsx - Simple image generator
│   ├── StudioPage.jsx - AI Studio (Images/Videos/Audio/3D)
│   └── TemplatesPage.jsx - Code templates library

Backend (FastAPI + MongoDB)
├── /api/auth/* - Authentication (JWT)
├── /api/chats/* - Chat management
├── /api/chats/{id}/messages - Chat messages + AI
├── /api/chats/{id}/stream - Streaming responses (SSE)
├── /api/projects/* - Project CRUD
├── /api/projects/{id}/generate - AI code generation
├── /api/images/generate - AI image generation (GPT Image 1)
├── /api/videos/generate - AI video generation (Sora 2)
├── /api/audio/generate - AI audio generation (TTS)
├── /api/audio/voices - Get available voices
├── /api/models3d/generate - 3D model generation (fal.ai)
└── /api/templates - Code templates
```

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | User registration |
| POST | /api/auth/login | User login |
| GET | /api/auth/me | Get current user |
| POST | /api/auth/forgot-password | Request password reset email |
| POST | /api/auth/reset-password | Reset password with token |
| GET | /api/auth/verify-reset-token | Verify if reset token is valid |
| GET/POST/PUT/DELETE | /api/chats/* | Chat CRUD |
| GET/POST | /api/chats/{id}/messages | Chat messages |
| POST | /api/chats/{id}/stream | Streaming chat (SSE) |
| GET/POST/PUT/DELETE | /api/projects/* | Project CRUD |
| POST | /api/projects/{id}/generate | AI code generation |
| POST | /api/images/generate | AI image generation |
| POST | /api/videos/generate | AI video generation |
| POST | /api/audio/generate | AI audio generation |
| GET | /api/audio/voices | Get available TTS voices |
| POST | /api/models3d/generate | 3D model generation |
| GET | /api/templates | Get all templates |
| GET | /api/templates/{id} | Get template by ID |

## Testing Status (January 2025)
- **Backend Tests**: 24/24 passed (100%)
- **Frontend Tests**: All UI features working (100%)
- **Bug Fix Tests**: 22/22 passed (100%) - iteration_5.json
- **Test Files**: 
  - `/app/tests/test_robotica_api.py`
  - `/app/tests/test_bug_fixes.py`

## Recent Bug Fixes (January 14, 2025)

### Feature: Google OAuth ✅ IMPLEMENTED (January 15, 2025)
- **Description**: Social login with Google using Emergent Auth
- **Components**:
  - `AuthPage.jsx` - Updated with "Continue with Google" button
  - `AuthCallback.jsx` - New component to handle OAuth callback
  - `App.js` - Updated routing to detect session_id in URL hash
- **Backend Endpoint**: `POST /api/auth/google/callback`
- **Flow**: User clicks Google button → Redirects to Emergent Auth → Returns with session_id → Exchanges for JWT token
- **New Users**: Automatically created with 35 free credits
- **Existing Users**: Merged by email

### Feature: Two-Factor Authentication (MFA) ✅ IMPLEMENTED (January 15, 2025)
- **Description**: TOTP-based 2FA with backup codes
- **Components**:
  - `MFASetup.jsx` - Setup wizard with QR code and backup codes
  - `MFAVerify.jsx` - Login verification component
  - `ProfilePage.jsx` - Security section with 2FA toggle
- **Backend Endpoints**:
  - `GET /api/auth/mfa/status` - Get MFA status
  - `POST /api/auth/mfa/setup` - Generate TOTP secret and QR
  - `POST /api/auth/mfa/verify` - Verify and enable MFA
  - `POST /api/auth/mfa/disable` - Disable MFA
  - `POST /api/auth/mfa/login-verify` - Verify MFA during login
- **Features**:
  - QR code generation for authenticator apps
  - Manual entry option (secret key)
  - 8 backup codes (single use)
  - Compatible with Google Authenticator, Authy, etc.
- **Translations**: Added mfa section for all 12 languages

### Feature: Password Reset ✅ IMPLEMENTED (January 15, 2025)
- **Description**: Complete "Forgot Password" flow for account recovery
- **Components**:
  - `ForgotPasswordPage.jsx` - Email input form to request reset link
  - `ResetPasswordPage.jsx` - New password form with token validation
- **Backend Endpoints**:
  - `POST /api/auth/forgot-password` - Generates reset token, sends email via Resend
  - `POST /api/auth/reset-password` - Validates token and updates password
  - `GET /api/auth/verify-reset-token` - Checks if token is valid
- **Translations**: Added forgotPassword and resetPassword sections for all 12 languages
- **Email Service**: Uses Resend API (requires domain verification for production emails)
- **Token Expiry**: 1 hour
- **Files Modified**: 
  - `/app/backend/server.py`
  - `/app/frontend/src/App.js`
  - `/app/frontend/src/pages/AuthPage.jsx`
  - `/app/frontend/src/pages/ForgotPasswordPage.jsx` (NEW)
  - `/app/frontend/src/pages/ResetPasswordPage.jsx` (NEW)
  - `/app/frontend/src/i18n/translations.js`

### Bug #1: Language Persistence ✅ FIXED
- **Problem**: Language selection did not persist when navigating between pages
- **Solution**: Updated i18n configuration to save language to localStorage on change
- **Files Modified**: `/app/frontend/src/i18n/index.js`

### Bug #2: Mobile Chat Input Size ✅ FIXED
- **Problem**: Chat input area was too small on mobile devices
- **Solution**: Added responsive height classes (min-h-[100px] on mobile, md:min-h-[60px] on desktop)
- **Files Modified**: `/app/frontend/src/pages/ChatPage.jsx`

### Bug #3: Real-Time Internet Access ✅ FIXED
- **Problem**: Chat did not have access to real-time internet information
- **Solution**: Integrated Wikipedia API for web search, triggers on keywords like "busca", "actual", "internet"
- **Files Modified**: `/app/backend/server.py`

### Bug #4: Image Rendering in Chat ✅ FIXED
- **Problem**: Chat could not display images in markdown responses
- **Solution**: Updated renderMarkdown function to support image syntax ![alt](url)
- **Files Modified**: `/app/frontend/src/pages/ChatPage.jsx`

### Bug #5: Translations Missing in Explore/Support/Profile ✅ FIXED
- **Problem**: ExplorePage, SupportPage, and ProfilePage had hardcoded strings that didn't change with language
- **Solution**: Added complete translations for all 12 languages (en, es, fr, de, pt, zh, ja, ko, ar, hi, it, ru) including `explore`, `support`, and `profile` sections
- **Files Modified**: 
  - `/app/frontend/src/i18n/translations.js` (added explore, support, profile sections for ALL languages)
  - `/app/frontend/src/pages/ExplorePage.jsx`
  - `/app/frontend/src/pages/SupportPage.jsx`

### Bug #6: Profile/Admin Pages Missing Translations ✅ FIXED (January 14, 2025)
- **Problem**: ProfilePage and AdminPage had hardcoded Spanish strings in toast messages
- **Solution**: 
  - Added `admin` and `credits` translation sections for ALL 12 languages
  - Updated ProfilePage.jsx to use t() for all toast messages (profileUpdated, errorSaving, linkCopied)
  - Updated AdminPage.jsx to use t() for all toast messages (accessDenied, noPermission, errorLoading)
  - Added missing profile keys: `profileUpdated`, `errorSaving`
  - Added missing admin keys: `accessDenied`, `noPermission`, `errorLoading`
- **Files Modified**: 
  - `/app/frontend/src/i18n/translations.js` (added admin, credits sections for ALL 12 languages)
  - `/app/frontend/src/pages/ProfilePage.jsx`
  - `/app/frontend/src/pages/AdminPage.jsx`

### Bug #7: Pricing Page Not Translating ✅ FIXED (January 14, 2025)
- **Problem**: PricingPage.jsx had all text hardcoded in Spanish - not translating when language changed
- **Solution**: 
  - Added complete `pricing` translation section for ALL 12 languages with 40+ keys
  - Updated PricingPage.jsx to use t() for all UI text including:
    - Title, subtitle, payment methods
    - Tab labels (Monthly Plans, Buy Credits)
    - Plan badges (Most Popular, Current Plan)
    - Price labels (/month, credits/month)
    - Buttons (Subscribe, Start Free, Buy)
    - Credit package labels
    - Benefits (Never expire, Add to plan, One-time payment)
    - FAQ section (all 4 Q&A pairs)
    - Toast messages (payment verification, success, errors)
- **Files Modified**: 
  - `/app/frontend/src/i18n/translations.js` (added pricing section for ALL 12 languages)
  - `/app/frontend/src/pages/PricingPage.jsx`

## Payment Integration (January 14, 2025) ✅ COMPLETED

### Stripe Integration (LIVE)
- **Secret Key**: Configured in backend/.env
- **Publishable Key**: Configured in frontend/.env
- **Features**: Card payments, Crypto payments (USDC via Stripe)
- **Status**: ✅ LIVE

### PayPal Integration (LIVE)
- **Client ID**: Configured in backend/.env and frontend/.env
- **Secret**: Configured in backend/.env
- **Mode**: LIVE
- **Features**: Plan subscriptions, Credit package purchases
- **Endpoints**: 
  - POST `/api/paypal/create-order` - Create PayPal order
  - POST `/api/paypal/execute` - Execute payment after approval
- **Status**: ✅ LIVE

### USDC/Crypto Direct Wallet
- **Wallet Address**: 0x792E1E8d94c040aF69b6871189633985Cf835818
- **Network**: Ethereum (ERC-20)
- **Endpoint**: GET `/api/payments/crypto-info`
- **Status**: ✅ LIVE (manual verification required)

## Notes
- **3D Generation**: UI ready, returns placeholder without FAL_API_KEY
- **Video Generation**: Takes 2-5 minutes per video
- **Audio Generation**: Max 4096 characters per request
- **Streaming Chat**: Uses Server-Sent Events (SSE)
- **Web Search**: Uses Wikipedia API (DuckDuckGo sometimes blocked)
- **All AI integrations**: Use Emergent LLM Key

## Known Limitations
1. 3D generation requires FAL_API_KEY (currently placeholder)
2. Video generation can take up to 5 minutes
3. Audio text limited to 4096 characters
4. Contact form emails not sending (requires RESEND_API_KEY)

## Future Enhancements (Backlog)
1. Real 3D generation with fal.ai integration
2. Image editing capabilities
3. Voice cloning for TTS
4. Music generation
5. Real-time collaboration on projects
6. More code templates
7. Configure Resend for contact form emails

## Recent Updates (January 2025)

### Public Projects / Explore Feature ✅
**Added:** Ability to share projects publicly and explore community projects

**New Features:**
- **Explore Page** (`/explore`) - Browse all public projects from the community
- **Project Publishing** - Toggle projects between public/private
- **Clone Projects** - One-click clone of any public project to your own account
- **Project Stats** - Track clone counts for each project
- **Notification System** - Creators get notified when someone clones their project

**New API Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| PUT | /api/projects/{id}/publish | Toggle project public/private |
| GET | /api/explore | Get all public projects |
| GET | /api/explore/{id} | Get single public project |
| POST | /api/projects/{id}/clone | Clone a public project |
| GET | /api/notifications | Get user notifications |
| GET | /api/notifications/unread-count | Get unread notification count |
| PUT | /api/notifications/{id}/read | Mark notification as read |
| PUT | /api/notifications/read-all | Mark all notifications as read |
| DELETE | /api/notifications/{id} | Delete a notification |

**New Components:**
- `NotificationBell.jsx` - Notification bell with badge and dropdown

**Database Updates:**
- Projects now include: `is_public`, `author_name`, `clone_count` fields
- New `notifications` collection: `{id, user_id, type, message, data, read, created_at}`

### Payment System / Subscriptions ✅
**Added:** Complete payment system with Stripe integration

**Pricing Plans:**
| Plan | Price | Credits | Key Features |
|------|-------|---------|--------------|
| Free | $0 | 50/month | Basic chat (GPT-4o-mini), 5 image generations |
| Pro | $20/month | 1,000/month | GPT-5.2 & Claude, unlimited images, 10 videos, TTS |
| Enterprise | $99/month | 10,000/month | All models, unlimited everything, 3D, API access |

**New API Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/pricing | Get all pricing plans |
| GET | /api/subscription | Get user's current subscription |
| POST | /api/checkout | Create Stripe checkout session |
| GET | /api/checkout/status/{id} | Get payment status & activate subscription |
| POST | /api/webhook/stripe | Handle Stripe webhooks |
| GET | /api/payments/history | Get payment history |

**New Components:**
- `PricingPage.jsx` - Full pricing page with plan cards, FAQ, payment status

**New Collections:**
- `payment_transactions`: `{id, user_id, plan_id, amount, currency, session_id, status, payment_status, created_at}`
- `subscriptions`: `{user_id, plan_id, plan_name, credits, credits_used, expires_at}`

### Complete App Features (January 2025) ✅

**All features now implemented for a production-ready AI application:**

1. **Credit System**
   - Credit consumption on all AI actions (chat: 1, image: 5, video: 50, audio: 3, 3D: 25, code: 2)
   - Visual credit counter in dashboard sidebar
   - Low credit alerts (< 20%)
   - Credit verification before each generation

2. **User Profile Page** (`/profile`)
   - Profile editing (name, bio)
   - Usage statistics with charts
   - Favorites management
   - Payment history
   - Referral program dashboard

3. **Referral System**
   - Unique referral codes (REF + hash)
   - Shareable referral links
   - 25 credits for referrer, 10 for new user
   - Referral tracking and stats

4. **Usage Analytics**
   - Per-action usage breakdown
   - Monthly statistics
   - Total credits consumed
   - Historical tracking

5. **Favorites System**
   - Save images, videos, audio, projects
   - Quick access to saved content
   - Delete from favorites

6. **Annual Pricing Option**
   - 20% discount on yearly plans
   - Pro: $192/year (vs $240)
   - Enterprise: $950/year (vs $1188)

**New API Endpoints:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/profile | Get user profile with subscription |
| PUT | /api/profile | Update profile (name, bio) |
| GET | /api/credits | Get current credits and costs |
| GET | /api/usage | Get usage history |
| GET | /api/usage/stats | Get aggregated usage stats |
| GET | /api/favorites | Get user favorites |
| POST | /api/favorites | Add to favorites |
| DELETE | /api/favorites/{id} | Remove from favorites |
| GET | /api/referrals | Get referral info and stats |
| POST | /api/referrals/apply | Apply a referral code |

**New Frontend Components:**
- `CreditsDisplay.jsx` - Credit counter with progress bar
- `ProfilePage.jsx` - Complete user profile with tabs

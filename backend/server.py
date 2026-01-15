from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Request, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration
from emergentintegrations.llm.openai.video_generation import OpenAIVideoGeneration
from emergentintegrations.llm.openai import OpenAITextToSpeech
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest
import base64
import asyncio
from fastapi.responses import StreamingResponse
import httpx
import resend
import paypalrestsdk
import pyotp
import qrcode
from io import BytesIO
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'robotica-ai-secret-key-2024')
JWT_ALGORITHM = "HS256"

# LLM Config
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# NewsAPI.ai Config
NEWSAPI_AI_KEY = os.environ.get('NEWSAPI_AI_KEY')

# Stripe Config
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY')

# PayPal Config
PAYPAL_CLIENT_ID = os.environ.get('PAYPAL_CLIENT_ID')
PAYPAL_CLIENT_SECRET = os.environ.get('PAYPAL_CLIENT_SECRET')
PAYPAL_MODE = os.environ.get('PAYPAL_MODE', 'live')

# Configure PayPal
if PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET:
    paypalrestsdk.configure({
        "mode": PAYPAL_MODE,
        "client_id": PAYPAL_CLIENT_ID,
        "client_secret": PAYPAL_CLIENT_SECRET
    })

# USDC Wallet Config
USDC_WALLET_ADDRESS = os.environ.get('USDC_WALLET_ADDRESS')
USDC_NETWORK = os.environ.get('USDC_NETWORK', 'ethereum')

# Email Config (Resend)
RESEND_API_KEY = os.environ.get('RESEND_API_KEY')
SUPPORT_EMAIL = "support@robotica-iatech.com"
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
RESEND_FROM_EMAIL = os.environ.get('RESEND_FROM_EMAIL', 'onboarding@resend.dev')

# Initialize Resend
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

# Pricing Plans
PRICING_PLANS = {
    "free": {
        "name": "Free",
        "price": 0.0,
        "price_yearly": 0.0,
        "credits": 35,
        "features": [
            "35 AI credits/month",
            "Basic chat",
            "Public projects only",
            "Community support"
        ]
    },
    "standard": {
        "name": "Standard",
        "price": 25.0,
        "price_yearly": 255.0,  # Save $45/year
        "credits": 200,
        "features": [
            "200 AI credits/month",
            "GPT-5.2 access",
            "Image generation",
            "Video generation",
            "Audio generation (TTS)",
            "Private projects",
            "GitHub integration",
            "Priority support"
        ]
    },
    "premium": {
        "name": "Premium",
        "price": 200.0,
        "price_yearly": 2040.0,  # Save $360/year
        "credits": 1200,
        "features": [
            "1,200 AI credits/month",
            "All AI models (GPT-5.2, Claude, Gemini)",
            "Unlimited image generation",
            "Unlimited video generation",
            "3D model generation",
            "1M context window",
            "Ultra thinking mode",
            "Custom AI agents",
            "High-performance computing",
            "Dedicated support"
        ]
    }
}

# Credit Packages (extra credits - never expire)
CREDIT_PACKAGES = {
    "pack_25": {
        "name": "25 Credits",
        "credits": 25,
        "price": 5.0
    },
    "pack_50": {
        "name": "50 Credits",
        "credits": 50,
        "price": 10.0
    },
    "pack_100": {
        "name": "100 Credits",
        "credits": 100,
        "price": 20.0
    },
    "pack_500": {
        "name": "500 Credits",
        "credits": 500,
        "price": 50.0
    },
    "pack_1000": {
        "name": "1,000 Credits",
        "credits": 1000,
        "price": 75.0
    }
}

# Credit costs per action
CREDIT_COSTS = {
    "chat_message": 1,
    "image_generation": 5,
    "video_generation": 50,
    "audio_generation": 3,
    "3d_generation": 25,
    "code_generation": 2
}

app = FastAPI(title="Robotica-AI API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    created_at: str
    is_admin: Optional[bool] = False
    plan_id: Optional[str] = None
    credits: Optional[int] = 0

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class ChatCreate(BaseModel):
    title: str = "Nuevo chat"

class ChatResponse(BaseModel):
    id: str
    user_id: str
    title: str
    created_at: str
    updated_at: str

class MessageCreate(BaseModel):
    content: str
    chat_id: Optional[str] = None  # Optional since it comes from URL path

class MessageResponse(BaseModel):
    id: str
    chat_id: str
    role: str
    content: str
    created_at: str

class ProjectCreate(BaseModel):
    name: str
    type: str  # website, app, game
    description: Optional[str] = ""

class ProjectResponse(BaseModel):
    id: str
    user_id: str
    name: str
    type: str
    description: str
    html_code: str
    css_code: str
    js_code: str
    created_at: str
    updated_at: str
    is_public: bool = False
    author_name: Optional[str] = None
    clone_count: int = 0

class CodeGenerateRequest(BaseModel):
    project_id: str
    prompt: str

class ImageGenerateRequest(BaseModel):
    prompt: str
    style: Optional[str] = "natural"

class VideoGenerateRequest(BaseModel):
    prompt: str
    duration: int = 4  # 4, 8, or 12 seconds
    size: str = "1280x720"  # 1280x720, 1792x1024, 1024x1792, 1024x1024

class StreamMessageRequest(BaseModel):
    content: str
    chat_id: str

class AudioGenerateRequest(BaseModel):
    text: str
    voice: str = "alloy"  # alloy, ash, coral, echo, fable, nova, onyx, sage, shimmer
    model: str = "tts-1"  # tts-1 or tts-1-hd
    speed: float = 1.0

class Model3DGenerateRequest(BaseModel):
    prompt: str
    format: str = "glb"  # glb, obj, fbx

class NotificationResponse(BaseModel):
    id: str
    user_id: str
    type: str  # clone, like, comment, follow
    message: str
    data: dict = {}
    read: bool = False
    created_at: str

class CheckoutRequest(BaseModel):
    plan_id: str
    origin_url: str

class PaymentTransactionResponse(BaseModel):
    id: str
    user_id: str
    plan_id: str
    amount: float
    currency: str
    session_id: str
    status: str
    payment_status: str
    created_at: str

class UserSubscription(BaseModel):
    plan_id: str
    plan_name: str
    credits: int
    credits_used: int
    expires_at: Optional[str] = None

class FavoriteItem(BaseModel):
    id: str
    user_id: str
    type: str  # image, video, audio, project
    content_url: Optional[str] = None
    content_data: Optional[dict] = None
    title: str
    created_at: str

class UsageRecord(BaseModel):
    id: str
    user_id: str
    action: str  # chat, image, video, audio, 3d, code
    credits_used: int
    details: Optional[dict] = None
    created_at: str

class ReferralInfo(BaseModel):
    referral_code: str
    referrals_count: int
    credits_earned: int
    referral_link: str

class UserProfile(BaseModel):
    id: str
    name: str
    email: str
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    referral_code: str
    created_at: str
    subscription: Optional[UserSubscription] = None

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {"user_id": user_id, "exp": datetime.now(timezone.utc).timestamp() + 86400 * 7}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuario no encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

# Admin emails with unlimited credits (add your email here)
ADMIN_EMAILS = [
    "admin@robotica-aitech.com",
    "owner@robotica-aitech.com"
]

async def get_user_credits(user_id: str) -> dict:
    """Get user's current credits and subscription info"""
    # Check if user is admin
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user and (user.get("is_admin") or user.get("email") in ADMIN_EMAILS):
        return {
            "plan_id": "unlimited",
            "plan_name": "Admin (Unlimited)",
            "credits": 999999,
            "credits_used": 0,
            "credits_remaining": 999999,
            "bonus_credits": 0,
            "is_admin": True
        }
    
    subscription = await db.subscriptions.find_one({"user_id": user_id}, {"_id": 0})
    if not subscription:
        # Default free plan
        return {
            "plan_id": "free",
            "plan_name": "Free",
            "credits": 35,
            "credits_used": 0,
            "credits_remaining": 35,
            "bonus_credits": 0
        }
    
    bonus = subscription.get("bonus_credits", 0)
    remaining = (subscription["credits"] - subscription.get("credits_used", 0)) + bonus
    
    return {
        **subscription,
        "bonus_credits": bonus,
        "credits_remaining": remaining
    }

async def consume_credits(user_id: str, action: str, details: dict = None) -> bool:
    """Consume credits for an action. Returns True if successful, raises error if insufficient."""
    # Check if user is admin (unlimited credits)
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user and (user.get("is_admin") or user.get("email") in ADMIN_EMAILS):
        # Admin users don't consume credits, just record usage
        usage_record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "action": action,
            "credits_used": 0,  # Free for admin
            "details": details or {},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.usage_history.insert_one(usage_record)
        return True
    
    cost = CREDIT_COSTS.get(action, 1)
    credits_info = await get_user_credits(user_id)
    
    if credits_info["credits_remaining"] < cost:
        raise HTTPException(
            status_code=402, 
            detail=f"Créditos insuficientes. Necesitas {cost} créditos, tienes {credits_info['credits_remaining']}. Actualiza tu plan."
        )
    
    # Update credits used
    await db.subscriptions.update_one(
        {"user_id": user_id},
        {"$inc": {"credits_used": cost}},
        upsert=True
    )
    
    # If no subscription exists, create default free subscription
    existing = await db.subscriptions.find_one({"user_id": user_id})
    if not existing:
        await db.subscriptions.update_one(
            {"user_id": user_id},
            {"$set": {
                "plan_id": "free",
                "plan_name": "Free", 
                "credits": 50,
                "credits_used": cost
            }},
            upsert=True
        )
    
    # Record usage
    usage_record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "action": action,
        "credits_used": cost,
        "details": details or {},
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.usage_history.insert_one(usage_record)
    
    return True

def generate_referral_code(user_id: str) -> str:
    """Generate a unique referral code for user"""
    import hashlib
    hash_obj = hashlib.md5(user_id.encode())
    return f"REF{hash_obj.hexdigest()[:8].upper()}"

async def reward_referrer(user_id: str, plan_name: str):
    """Give 25 credits to the referrer when referred user pays for a plan"""
    # Find the user who paid
    user = await db.users.find_one({"id": user_id})
    if not user or not user.get("referred_by"):
        return None
    
    # Check if referrer was already rewarded for this user
    existing_reward = await db.referral_rewards.find_one({
        "referrer_id": user["referred_by"],
        "referred_user_id": user_id
    })
    
    if existing_reward:
        return None  # Already rewarded
    
    # Give 25 credits to referrer
    await db.subscriptions.update_one(
        {"user_id": user["referred_by"]},
        {"$inc": {"credits": 25}},
        upsert=True
    )
    
    # Record the reward
    await db.referral_rewards.insert_one({
        "id": str(uuid.uuid4()),
        "referrer_id": user["referred_by"],
        "referred_user_id": user_id,
        "plan_name": plan_name,
        "credits_given": 25,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    logger.info(f"Referral reward: 25 credits given to {user['referred_by']} for referral {user_id}")
    return user["referred_by"]

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserCreate, referral_code: Optional[str] = None):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email ya registrado")
    
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_referral_code = generate_referral_code(user_id)
    
    user_doc = {
        "id": user_id,
        "email": data.email,
        "password": hash_password(data.password),
        "name": data.name,
        "referral_code": user_referral_code,
        "referred_by": None,
        "avatar_url": None,
        "bio": None,
        "created_at": now
    }
    
    # Check if referred by someone (save reference, reward later when they pay)
    if referral_code:
        referrer = await db.users.find_one({"referral_code": referral_code})
        if referrer:
            user_doc["referred_by"] = referrer["id"]
            # Give bonus credits to new user (10 credits)
            await db.subscriptions.update_one(
                {"user_id": user_id},
                {"$set": {"plan_id": "free", "plan_name": "Free", "credits": 60, "credits_used": 0}},
                upsert=True
            )
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id)
    return TokenResponse(
        token=token,
        user=UserResponse(id=user_id, email=data.email, name=data.name, created_at=now)
    )

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    
    # Handle both password_hash and password field names for backwards compatibility
    password_field = user.get("password_hash") or user.get("password") if user else None
    
    if not user or not password_field or not verify_password(data.password, password_field):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    # Check if MFA is enabled
    if user.get("mfa_enabled"):
        # Create temporary token for MFA verification
        temp_payload = {
            "user_id": user["id"],
            "type": "mfa_pending",
            "exp": datetime.now(timezone.utc).timestamp() + 300  # 5 minutes
        }
        temp_token = jwt.encode(temp_payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
        
        return {
            "mfa_required": True,
            "temp_token": temp_token,
            "message": "Se requiere verificación MFA"
        }
    
    token = create_token(user["id"])
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user["id"], 
            email=user["email"], 
            name=user["name"], 
            created_at=user["created_at"],
            is_admin=user.get("is_admin", False),
            plan_id=user.get("plan_id"),
            credits=user.get("credits", 0)
        )
    )

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

@api_router.post("/auth/forgot-password")
async def forgot_password(data: ForgotPasswordRequest):
    """Send password reset email"""
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    
    # Always return success to prevent email enumeration
    if not user:
        return {"message": "Si el email existe, recibirás un enlace para restablecer tu contraseña"}
    
    # Generate reset token
    import secrets
    reset_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
    
    # Store reset token
    await db.password_resets.delete_many({"user_id": user["id"]})  # Remove old tokens
    await db.password_resets.insert_one({
        "user_id": user["id"],
        "email": data.email,
        "token": reset_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Build reset URL - use frontend URL or default
    frontend_url = os.environ.get('FRONTEND_URL', 'https://robotica-ai.preview.emergentagent.com')
    reset_url = f"{frontend_url}/reset-password?token={reset_token}"
    
    # Try to send email via Resend
    if RESEND_API_KEY:
        try:
            resend.api_key = RESEND_API_KEY
            resend.Emails.send({
                "from": RESEND_FROM_EMAIL,
                "to": data.email,
                "subject": "Restablecer contraseña - Robotica-AI",
                "html": f"""
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #7c3aed;">Restablecer Contraseña</h2>
                    <p>Hola {user.get('name', 'Usuario')},</p>
                    <p>Recibimos una solicitud para restablecer tu contraseña en Robotica-AI.</p>
                    <p>Haz clic en el siguiente enlace para crear una nueva contraseña:</p>
                    <p style="margin: 20px 0;">
                        <a href="{reset_url}" style="background: linear-gradient(135deg, #7c3aed, #a855f7); color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">
                            Restablecer Contraseña
                        </a>
                    </p>
                    <p style="color: #666; font-size: 14px;">Este enlace expirará en 1 hora.</p>
                    <p style="color: #666; font-size: 14px;">Si no solicitaste este cambio, ignora este email.</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                    <p style="color: #999; font-size: 12px;">© 2024 Robotica-AI</p>
                </div>
                """
            })
            logger.info(f"Password reset email sent to {data.email}")
        except Exception as e:
            logger.error(f"Failed to send reset email: {e}")
            # Log the reset URL for debugging when email fails
            logger.info(f"Reset URL (email failed): {reset_url}")
    else:
        # Log reset URL when Resend is not configured
        logger.info(f"Reset URL (Resend not configured): {reset_url}")
        logger.info(f"Email: {data.email}, Token: {reset_token}")
    
    return {"message": "Si el email existe, recibirás un enlace para restablecer tu contraseña"}

@api_router.post("/auth/reset-password")
async def reset_password(data: ResetPasswordRequest):
    """Reset password using token"""
    # Find valid reset token
    reset_record = await db.password_resets.find_one({"token": data.token}, {"_id": 0})
    
    if not reset_record:
        raise HTTPException(status_code=400, detail="Token inválido o expirado")
    
    # Check expiration
    expires_at = datetime.fromisoformat(reset_record["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires_at:
        await db.password_resets.delete_one({"token": data.token})
        raise HTTPException(status_code=400, detail="Token expirado. Solicita uno nuevo.")
    
    # Update password - update both fields and unset the old one for consistency
    new_password_hash = hash_password(data.new_password)
    await db.users.update_one(
        {"id": reset_record["user_id"]},
        {
            "$set": {"password_hash": new_password_hash, "password": new_password_hash},
            "$unset": {}  # Keep both for backwards compatibility
        }
    )
    
    # Delete used token
    await db.password_resets.delete_one({"token": data.token})
    
    logger.info(f"Password reset successful for user {reset_record['user_id']}")
    
    return {"message": "Contraseña actualizada exitosamente"}

@api_router.get("/auth/verify-reset-token")
async def verify_reset_token(token: str):
    """Verify if a reset token is valid"""
    reset_record = await db.password_resets.find_one({"token": token}, {"_id": 0})
    
    if not reset_record:
        raise HTTPException(status_code=400, detail="Token inválido")
    
    expires_at = datetime.fromisoformat(reset_record["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=400, detail="Token expirado")
    
    return {"valid": True, "email": reset_record["email"]}

# ==================== GOOGLE OAUTH (EMERGENT AUTH) ====================

class GoogleAuthCallback(BaseModel):
    session_id: str

@api_router.post("/auth/google/callback")
async def google_auth_callback(data: GoogleAuthCallback, response: Response):
    """
    Process Google OAuth callback from Emergent Auth
    REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    """
    try:
        # Exchange session_id for user data from Emergent Auth
        async with httpx.AsyncClient() as client:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": data.session_id}
            )
            
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session ID")
            
            google_user = auth_response.json()
        
        # Check if user exists
        existing_user = await db.users.find_one({"email": google_user["email"]}, {"_id": 0})
        
        if existing_user:
            # Update existing user with Google data
            await db.users.update_one(
                {"email": google_user["email"]},
                {"$set": {
                    "name": google_user.get("name", existing_user.get("name")),
                    "picture": google_user.get("picture"),
                    "google_id": google_user.get("id"),
                    "auth_provider": "google",
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            user_id = existing_user["id"]
            is_new_user = False
        else:
            # Create new user
            user_id = str(uuid.uuid4())
            referral_code = secrets.token_urlsafe(8)
            
            new_user = {
                "id": user_id,
                "email": google_user["email"],
                "name": google_user.get("name", google_user["email"].split("@")[0]),
                "picture": google_user.get("picture"),
                "google_id": google_user.get("id"),
                "auth_provider": "google",
                "password_hash": None,  # No password for Google users
                "referral_code": referral_code,
                "credits": 35,  # Free credits for new users
                "mfa_enabled": False,
                "mfa_secret": None,
                "is_admin": google_user["email"] in ADMIN_EMAILS,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(new_user)
            is_new_user = True
        
        # Store session token from Emergent
        session_token = google_user.get("session_token")
        if session_token:
            await db.user_sessions.update_one(
                {"user_id": user_id},
                {"$set": {
                    "user_id": user_id,
                    "session_token": session_token,
                    "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
                    "created_at": datetime.now(timezone.utc)
                }},
                upsert=True
            )
        
        # Create our JWT token
        token = create_token(user_id)
        
        # Get updated user
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        
        # Set session cookie
        response.set_cookie(
            key="session_token",
            value=session_token or token,
            httponly=True,
            secure=True,
            samesite="none",
            max_age=7 * 24 * 60 * 60,  # 7 days
            path="/"
        )
        
        return {
            "token": token,
            "user": {
                "id": user["id"],
                "email": user["email"],
                "name": user["name"],
                "picture": user.get("picture"),
                "is_admin": user.get("is_admin", False),
                "mfa_enabled": user.get("mfa_enabled", False),
                "auth_provider": "google"
            },
            "is_new_user": is_new_user
        }
        
    except httpx.HTTPError as e:
        logger.error(f"Google auth error: {e}")
        raise HTTPException(status_code=500, detail="Error authenticating with Google")

# ==================== MFA (TOTP) ENDPOINTS ====================

class MFASetupResponse(BaseModel):
    secret: str
    qr_code: str
    otpauth_url: str

class MFAVerifyRequest(BaseModel):
    code: str

class MFADisableRequest(BaseModel):
    code: str
    password: Optional[str] = None

@api_router.post("/auth/mfa/setup", response_model=MFASetupResponse)
async def setup_mfa(user: dict = Depends(get_current_user)):
    """Setup MFA for user - generates secret and QR code"""
    
    if user.get("mfa_enabled"):
        raise HTTPException(status_code=400, detail="MFA ya está habilitado")
    
    # Generate new TOTP secret
    secret = pyotp.random_base32()
    
    # Create TOTP object
    totp = pyotp.TOTP(secret)
    
    # Generate provisioning URI for authenticator apps
    otpauth_url = totp.provisioning_uri(
        name=user["email"],
        issuer_name="Robotica-AI"
    )
    
    # Generate QR code
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(otpauth_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Convert to base64
    buffered = BytesIO()
    img.save(buffered, format="PNG")
    qr_base64 = base64.b64encode(buffered.getvalue()).decode()
    
    # Store secret temporarily (not enabled yet)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"mfa_secret_pending": secret}}
    )
    
    return MFASetupResponse(
        secret=secret,
        qr_code=f"data:image/png;base64,{qr_base64}",
        otpauth_url=otpauth_url
    )

@api_router.post("/auth/mfa/verify")
async def verify_mfa_setup(data: MFAVerifyRequest, user: dict = Depends(get_current_user)):
    """Verify MFA code and enable MFA for user"""
    
    pending_secret = user.get("mfa_secret_pending")
    if not pending_secret:
        raise HTTPException(status_code=400, detail="No hay configuración MFA pendiente")
    
    totp = pyotp.TOTP(pending_secret)
    
    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Código inválido")
    
    # Enable MFA
    await db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {
                "mfa_enabled": True,
                "mfa_secret": pending_secret
            },
            "$unset": {"mfa_secret_pending": ""}
        }
    )
    
    # Generate backup codes
    backup_codes = [secrets.token_hex(4) for _ in range(8)]
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"mfa_backup_codes": [bcrypt.hashpw(code.encode(), bcrypt.gensalt()).decode() for code in backup_codes]}}
    )
    
    return {
        "message": "MFA habilitado exitosamente",
        "backup_codes": backup_codes,
        "warning": "Guarda estos códigos de respaldo en un lugar seguro. No podrás verlos de nuevo."
    }

@api_router.post("/auth/mfa/disable")
async def disable_mfa(data: MFADisableRequest, user: dict = Depends(get_current_user)):
    """Disable MFA for user"""
    
    if not user.get("mfa_enabled"):
        raise HTTPException(status_code=400, detail="MFA no está habilitado")
    
    # Verify the code
    totp = pyotp.TOTP(user.get("mfa_secret", ""))
    
    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Código inválido")
    
    # For users with password, also verify password
    if user.get("password_hash") and data.password:
        if not verify_password(data.password, user["password_hash"]):
            raise HTTPException(status_code=400, detail="Contraseña inválida")
    
    # Disable MFA
    await db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {"mfa_enabled": False},
            "$unset": {"mfa_secret": "", "mfa_backup_codes": ""}
        }
    )
    
    return {"message": "MFA deshabilitado exitosamente"}

@api_router.get("/auth/mfa/status")
async def get_mfa_status(user: dict = Depends(get_current_user)):
    """Get MFA status for user"""
    return {
        "mfa_enabled": user.get("mfa_enabled", False),
        "auth_provider": user.get("auth_provider", "email")
    }

class MFALoginVerify(BaseModel):
    email: str
    code: str
    temp_token: str

@api_router.post("/auth/mfa/login-verify")
async def verify_mfa_login(data: MFALoginVerify):
    """Verify MFA code during login"""
    
    # Verify temp token
    try:
        payload = jwt.decode(data.temp_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "mfa_pending":
            raise HTTPException(status_code=400, detail="Token inválido")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=400, detail="Token inválido o expirado")
    
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    # Check TOTP code
    totp = pyotp.TOTP(user.get("mfa_secret", ""))
    
    if totp.verify(data.code, valid_window=1):
        # MFA verified - create full token
        token = create_token(user["id"])
        return {
            "token": token,
            "user": {
                "id": user["id"],
                "email": user["email"],
                "name": user["name"],
                "is_admin": user.get("is_admin", False),
                "mfa_enabled": True
            }
        }
    
    # Check backup codes
    backup_codes = user.get("mfa_backup_codes", [])
    for i, hashed_code in enumerate(backup_codes):
        if bcrypt.checkpw(data.code.encode(), hashed_code.encode()):
            # Remove used backup code
            backup_codes.pop(i)
            await db.users.update_one(
                {"id": user["id"]},
                {"$set": {"mfa_backup_codes": backup_codes}}
            )
            
            token = create_token(user["id"])
            return {
                "token": token,
                "user": {
                    "id": user["id"],
                    "email": user["email"],
                    "name": user["name"],
                    "is_admin": user.get("is_admin", False),
                    "mfa_enabled": True
                },
                "backup_code_used": True,
                "remaining_backup_codes": len(backup_codes)
            }
    
    raise HTTPException(status_code=400, detail="Código inválido")

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"], 
        email=user["email"], 
        name=user["name"], 
        created_at=user["created_at"],
        is_admin=user.get("is_admin", False),
        plan_id=user.get("plan_id"),
        credits=user.get("credits", 0)
    )

# ==================== CHAT ENDPOINTS ====================

@api_router.post("/chats", response_model=ChatResponse)
async def create_chat(data: ChatCreate, user: dict = Depends(get_current_user)):
    chat_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    chat_doc = {
        "id": chat_id,
        "user_id": user["id"],
        "title": data.title,
        "created_at": now,
        "updated_at": now
    }
    await db.chats.insert_one(chat_doc)
    return ChatResponse(**{k: v for k, v in chat_doc.items() if k != "_id"})

@api_router.get("/chats", response_model=List[ChatResponse])
async def get_chats(user: dict = Depends(get_current_user)):
    chats = await db.chats.find({"user_id": user["id"]}, {"_id": 0}).sort("updated_at", -1).to_list(100)
    return [ChatResponse(**chat) for chat in chats]

@api_router.get("/chats/{chat_id}", response_model=ChatResponse)
async def get_chat(chat_id: str, user: dict = Depends(get_current_user)):
    chat = await db.chats.find_one({"id": chat_id, "user_id": user["id"]}, {"_id": 0})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat no encontrado")
    return ChatResponse(**chat)

@api_router.delete("/chats/{chat_id}")
async def delete_chat(chat_id: str, user: dict = Depends(get_current_user)):
    result = await db.chats.delete_one({"id": chat_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Chat no encontrado")
    await db.messages.delete_many({"chat_id": chat_id})
    return {"message": "Chat eliminado"}

@api_router.put("/chats/{chat_id}")
async def update_chat(chat_id: str, data: ChatCreate, user: dict = Depends(get_current_user)):
    result = await db.chats.update_one(
        {"id": chat_id, "user_id": user["id"]},
        {"$set": {"title": data.title, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Chat no encontrado")
    return {"message": "Chat actualizado"}

# ==================== MESSAGE ENDPOINTS ====================

@api_router.get("/chats/{chat_id}/messages", response_model=List[MessageResponse])
async def get_messages(chat_id: str, user: dict = Depends(get_current_user)):
    chat = await db.chats.find_one({"id": chat_id, "user_id": user["id"]})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat no encontrado")
    messages = await db.messages.find({"chat_id": chat_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return [MessageResponse(**msg) for msg in messages]

# Helper function to check if web search is needed
def needs_web_search(message: str) -> bool:
    """Determine if a user message requires real-time web search."""
    search_triggers = [
        # Time-sensitive queries
        "hoy", "ahora", "actual", "últimas", "recientes", "último", "última", "ayer",
        "today", "now", "current", "latest", "recent", "yesterday", "this week", "esta semana",
        # Explicit search requests  
        "busca", "buscar", "encuentra", "search", "look up", "find", "google", "investiga",
        # News/events
        "noticias", "news", "noticia", "evento", "event", "sucedió", "happened", "pasó", "ocurrió",
        # Prices/data
        "precio", "price", "cotización", "valor", "stock", "bitcoin", "crypto", "criptomoneda",
        "dolar", "dollar", "euro", "bolsa", "mercado",
        # Weather
        "clima", "weather", "temperatura", "pronóstico", "lluvia", "sol",
        # Questions about current things
        "qué está pasando", "what's happening", "cuánto cuesta", "how much",
        "quién ganó", "who won", "resultado", "result", "ganador", "winner",
        # Internet/real-time
        "internet", "web", "online", "en línea", "tiempo real", "real time",
        # Sports
        "partido", "match", "game", "juego", "score", "marcador", "liga", "league",
        "futbol", "football", "soccer", "basketball", "tenis",
        # Politics/world
        "presidente", "president", "gobierno", "government", "elecciones", "election",
        "política", "politics", "guerra", "war", "conflicto",
        # Technology/trends
        "lanzamiento", "launch", "nuevo", "new", "tendencia", "trend", "viral"
    ]
    message_lower = message.lower()
    return any(trigger in message_lower for trigger in search_triggers)

# Helper function to perform web search
async def perform_web_search(query: str) -> str:
    """Perform web search using multiple sources for reliability."""
    # Use a proper bot User-Agent that Wikipedia accepts
    headers = {
        "User-Agent": "RoboticaAI/1.0 (https://robotica-aitech.com; support@robotica-aitech.com) Python/3.11",
        "Accept": "application/json"
    }
    
    results = []
    query_lower = query.lower()
    
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=headers, follow_redirects=True) as client:
            
            # Check for news queries - use NewsAPI.ai
            news_keywords = ["noticias", "news", "últimas", "latest", "hoy", "today", "actual", 
                           "pasó", "happened", "evento", "event", "noticia", "sucedió", 
                           "breaking", "trending", "viral", "última hora"]
            if NEWSAPI_AI_KEY and any(kw in query_lower for kw in news_keywords):
                try:
                    # Detect language - Spanish or English
                    lang = "spa" if any(w in query_lower for w in ["noticias", "últimas", "hoy", "qué", "pasó"]) else "eng"
                    
                    # Extract topic keywords
                    import re
                    topic_words = re.sub(r'(noticias|news|últimas|latest|dame|give me|cuáles|what|son|are|las|the|de|about|hoy|today|sobre)', '', query_lower, flags=re.IGNORECASE).strip()
                    
                    news_response = await client.get(
                        "https://eventregistry.org/api/v1/article/getArticles",
                        params={
                            "apiKey": NEWSAPI_AI_KEY,
                            "keyword": topic_words if topic_words else "breaking news",
                            "lang": lang,
                            "articlesCount": 5,
                            "articlesSortBy": "date",
                            "resultType": "articles"
                        }
                    )
                    
                    if news_response.status_code == 200:
                        news_data = news_response.json()
                        articles = news_data.get("articles", {}).get("results", [])
                        
                        if articles:
                            news_results = ["📰 **Noticias en Tiempo Real:**\n"]
                            for i, article in enumerate(articles[:5], 1):
                                title = article.get("title", "Sin título")
                                # Decode HTML entities
                                import html
                                title = html.unescape(title)
                                source = article.get("source", {}).get("title", "Fuente desconocida")
                                date_str = article.get("dateTime", "")[:16].replace("T", " ")
                                url = article.get("url", "")
                                body = article.get("body", "")[:200] + "..." if article.get("body") else ""
                                
                                news_results.append(f"**{i}. {title}**")
                                news_results.append(f"   📍 *{source}* | 🕐 {date_str}")
                                if body:
                                    news_results.append(f"   {body}")
                                if url:
                                    news_results.append(f"   🔗 [Leer más]({url})")
                                news_results.append("")
                            
                            results.append("\n".join(news_results))
                            results.append("*Fuente: NewsAPI.ai - Noticias en tiempo real*")
                except Exception as e:
                    logger.warning(f"NewsAPI.ai failed: {e}")
            
            # Check for crypto price queries - use Blockchain.info API (no rate limits)
            crypto_keywords = ["bitcoin", "btc", "ethereum", "eth", "crypto", "criptomoneda", "precio"]
            if any(kw in query_lower for kw in crypto_keywords):
                try:
                    # Blockchain.info API for Bitcoin prices - reliable and no rate limits
                    btc_response = await client.get("https://blockchain.info/ticker")
                    if btc_response.status_code == 200:
                        btc_data = btc_response.json()
                        usd_price = btc_data.get("USD", {}).get("last", 0)
                        eur_price = btc_data.get("EUR", {}).get("last", 0)
                        mxn_price = btc_data.get("MXN", {}).get("last", 0)
                        
                        results.append(f"💰 **Bitcoin (BTC) - Precio en tiempo real:**\n• USD: ${usd_price:,.2f}\n• EUR: €{eur_price:,.2f}\n• MXN: ${mxn_price:,.2f}\n📊 *Fuente: Blockchain.info*")
                except Exception as e:
                    logger.warning(f"Blockchain.info API failed: {e}")
            
            # Method 1: DuckDuckGo Instant Answer API (skip if we already have news)
            if len(results) < 2:
                try:
                    ddg_response = await client.get(
                        "https://api.duckduckgo.com/",
                        params={
                            "q": query,
                            "format": "json",
                            "no_html": 1,
                            "skip_disambig": 1
                        }
                    )
                    
                    if ddg_response.status_code == 200:
                        data = ddg_response.json()
                        
                        if data.get("Abstract"):
                            results.append(f"📖 **{data.get('AbstractSource', 'Fuente')}:** {data['Abstract']}")
                        
                        if data.get("Answer"):
                            results.append(f"✅ **Respuesta:** {data['Answer']}")
                        
                        related = data.get("RelatedTopics", [])[:3]
                        for topic in related:
                            if isinstance(topic, dict) and topic.get("Text"):
                                results.append(f"• {topic['Text'][:250]}")
                except Exception as e:
                    logger.warning(f"DuckDuckGo API failed: {e}")
            
            # Method 2: Wikipedia API for factual queries (skip if we already have enough)
            if len(results) < 2:
                try:
                    import re as regex
                    import urllib.parse
                    
                    # Clean query for Wikipedia
                    wiki_query = regex.sub(r'(busca|buscar|información|actual|sobre|qué es|what is|noticias|news|precio|price)', '', query, flags=regex.IGNORECASE).strip()
                    
                    if wiki_query and len(wiki_query) > 2:
                        wiki_search_params = {
                            "action": "query",
                            "list": "search",
                            "srsearch": wiki_query,
                            "format": "json",
                            "srlimit": 2
                        }
                        wiki_search_response = await client.get(
                            "https://es.wikipedia.org/w/api.php",
                            params=wiki_search_params
                        )
                        
                        if wiki_search_response.status_code == 200:
                            search_data = wiki_search_response.json()
                            search_results = search_data.get("query", {}).get("search", [])
                            
                            if search_results:
                                first_title = search_results[0].get("title", "")
                                encoded_title = urllib.parse.quote(first_title)
                                summary_response = await client.get(
                                    f"https://es.wikipedia.org/api/rest_v1/page/summary/{encoded_title}",
                                    headers={"Accept": "application/json"}
                                )
                                
                                if summary_response.status_code == 200:
                                    wiki_data = summary_response.json()
                                    if wiki_data.get("extract"):
                                        results.append(f"📚 **Wikipedia ({first_title}):** {wiki_data['extract'][:600]}")
                except Exception as e:
                    logger.debug(f"Wikipedia API failed: {e}")
            
            if results:
                return f"Fecha de búsqueda: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}\n\n" + "\n\n".join(results)
            
            return "No se encontraron resultados relevantes en la búsqueda web."
            
    except Exception as e:
        logger.error(f"Web search error: {e}")
        return f"Error en la búsqueda web: {str(e)}"

@api_router.post("/chats/{chat_id}/messages", response_model=MessageResponse)
async def send_message(chat_id: str, data: MessageCreate, user: dict = Depends(get_current_user)):
    chat = await db.chats.find_one({"id": chat_id, "user_id": user["id"]})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat no encontrado")
    
    # Save user message
    user_msg_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_msg = {
        "id": user_msg_id,
        "chat_id": chat_id,
        "role": "user",
        "content": data.content,
        "created_at": now
    }
    await db.messages.insert_one(user_msg)
    
    # Get chat history for context
    history = await db.messages.find({"chat_id": chat_id}, {"_id": 0}).sort("created_at", 1).to_list(50)
    
    # Check if web search is needed and perform it
    web_search_context = ""
    if needs_web_search(data.content):
        logger.info(f"Performing web search for: {data.content[:50]}...")
        search_results = await perform_web_search(data.content)
        if search_results:
            web_search_context = f"\n\n📡 **Información de Internet (búsqueda en tiempo real):**\n{search_results}\n\n---\n"
            logger.info("Web search completed successfully")
    
    # Generate AI response
    try:
        system_message = """Eres Robotica-AI, un asistente de inteligencia artificial avanzado creado por Robotica-AI Tech.

IMPORTANTE: Tienes ACCESO A INTERNET a través de búsqueda web integrada. Cuando recibas "📡 Información de Internet", usa esa información para responder con datos actualizados.

Capacidades:
- Búsqueda web en tiempo real para noticias, precios, eventos, clima
- Experto en programación, desarrollo web, aplicaciones y juegos
- Generación de código completo y funcional
- Respuestas en español o el idioma que el usuario prefiera

Instrucciones:
1. Si recibes información de Internet, ÚSALA para responder con datos actuales
2. Cita las fuentes cuando uses información de búsqueda web
3. Usa markdown para formatear (código, listas, negritas)
4. Sé conciso pero completo
5. NUNCA digas que no tienes acceso a internet - TÚ SÍ TIENES acceso mediante búsqueda web"""
        
        llm_chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"robotica-{chat_id}",
            system_message=system_message
        )
        llm_chat.with_model("openai", "gpt-5.2")
        
        # Build context from history
        context = "\n".join([f"{'Usuario' if m['role'] == 'user' else 'Asistente'}: {m['content']}" for m in history[-10:]])
        
        # Include web search results in the prompt if available
        prompt_text = f"Historial reciente:\n{context}\n"
        if web_search_context:
            prompt_text += f"\n{web_search_context}\n"
        prompt_text += f"\nUsuario: {data.content}"
        
        user_message = UserMessage(text=prompt_text)
        ai_response = await llm_chat.send_message(user_message)
        
    except Exception as e:
        logger.error(f"LLM Error: {e}")
        ai_response = "Lo siento, hubo un error al procesar tu mensaje. Por favor, intenta de nuevo."
    
    # Save AI response
    ai_msg_id = str(uuid.uuid4())
    ai_now = datetime.now(timezone.utc).isoformat()
    ai_msg = {
        "id": ai_msg_id,
        "chat_id": chat_id,
        "role": "assistant",
        "content": ai_response,
        "created_at": ai_now
    }
    await db.messages.insert_one(ai_msg)
    
    # Update chat timestamp and title if first message
    update_data = {"updated_at": ai_now}
    if chat["title"] == "Nuevo chat":
        update_data["title"] = data.content[:50] + ("..." if len(data.content) > 50 else "")
    await db.chats.update_one({"id": chat_id}, {"$set": update_data})
    
    return MessageResponse(**{k: v for k, v in ai_msg.items() if k != "_id"})

# ==================== PROJECT ENDPOINTS ====================

@api_router.post("/projects", response_model=ProjectResponse)
async def create_project(data: ProjectCreate, user: dict = Depends(get_current_user)):
    project_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    # Default templates based on type
    templates = {
        "website": {
            "html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>Mi Sitio Web</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <h1>Hola Mundo</h1>\n  <script src=\"script.js\"></script>\n</body>\n</html>",
            "css": "body {\n  font-family: Arial, sans-serif;\n  margin: 0;\n  padding: 20px;\n  background: #f0f0f0;\n}\n\nh1 {\n  color: #333;\n}",
            "js": "console.log('Sitio web cargado!');"
        },
        "app": {
            "html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>Mi App</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <div id=\"app\">\n    <header>Mi Aplicación</header>\n    <main></main>\n  </div>\n  <script src=\"script.js\"></script>\n</body>\n</html>",
            "css": "* { box-sizing: border-box; margin: 0; padding: 0; }\nbody { font-family: system-ui; }\n#app { min-height: 100vh; display: flex; flex-direction: column; }\nheader { background: #8b5cf6; color: white; padding: 1rem; }",
            "js": "document.addEventListener('DOMContentLoaded', () => {\n  console.log('App iniciada');\n});"
        },
        "game": {
            "html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>Mi Juego</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <canvas id=\"gameCanvas\" width=\"800\" height=\"600\"></canvas>\n  <script src=\"script.js\"></script>\n</body>\n</html>",
            "css": "body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #1a1a2e; }\ncanvas { border: 2px solid #8b5cf6; border-radius: 8px; }",
            "js": "const canvas = document.getElementById('gameCanvas');\nconst ctx = canvas.getContext('2d');\n\nctx.fillStyle = '#22c55e';\nctx.fillRect(100, 100, 50, 50);\n\nconsole.log('Juego iniciado!');"
        }
    }
    
    template = templates.get(data.type, templates["website"])
    
    project_doc = {
        "id": project_id,
        "user_id": user["id"],
        "name": data.name,
        "type": data.type,
        "description": data.description or "",
        "html_code": template["html"],
        "css_code": template["css"],
        "js_code": template["js"],
        "is_public": False,
        "author_name": user["name"],
        "clone_count": 0,
        "created_at": now,
        "updated_at": now
    }
    await db.projects.insert_one(project_doc)
    return ProjectResponse(**{k: v for k, v in project_doc.items() if k != "_id"})

@api_router.get("/projects", response_model=List[ProjectResponse])
async def get_projects(user: dict = Depends(get_current_user)):
    projects = await db.projects.find({"user_id": user["id"]}, {"_id": 0}).sort("updated_at", -1).to_list(100)
    return [ProjectResponse(**p) for p in projects]

@api_router.get("/projects/{project_id}", response_model=ProjectResponse)
async def get_project(project_id: str, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id, "user_id": user["id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    return ProjectResponse(**project)

@api_router.put("/projects/{project_id}")
async def update_project(project_id: str, html_code: str = None, css_code: str = None, js_code: str = None, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id, "user_id": user["id"]})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    
    update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if html_code is not None:
        update_data["html_code"] = html_code
    if css_code is not None:
        update_data["css_code"] = css_code
    if js_code is not None:
        update_data["js_code"] = js_code
    
    await db.projects.update_one({"id": project_id}, {"$set": update_data})
    return {"message": "Proyecto actualizado"}

class ProjectUpdateRequest(BaseModel):
    html_code: Optional[str] = None
    css_code: Optional[str] = None
    js_code: Optional[str] = None

@api_router.put("/projects/{project_id}/code")
async def update_project_code(project_id: str, data: ProjectUpdateRequest, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id, "user_id": user["id"]})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    
    update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if data.html_code is not None:
        update_data["html_code"] = data.html_code
    if data.css_code is not None:
        update_data["css_code"] = data.css_code
    if data.js_code is not None:
        update_data["js_code"] = data.js_code
    
    await db.projects.update_one({"id": project_id}, {"$set": update_data})
    updated = await db.projects.find_one({"id": project_id}, {"_id": 0})
    return ProjectResponse(**updated)

@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user: dict = Depends(get_current_user)):
    result = await db.projects.delete_one({"id": project_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    return {"message": "Proyecto eliminado"}

# ==================== PUBLIC PROJECTS / EXPLORE ====================

@api_router.put("/projects/{project_id}/publish")
async def toggle_project_visibility(project_id: str, user: dict = Depends(get_current_user)):
    """Toggle project public/private status"""
    project = await db.projects.find_one({"id": project_id, "user_id": user["id"]})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    
    new_status = not project.get("is_public", False)
    await db.projects.update_one(
        {"id": project_id},
        {"$set": {"is_public": new_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"is_public": new_status, "message": "Proyecto publicado" if new_status else "Proyecto ahora es privado"}

@api_router.get("/explore")
async def get_public_projects(
    type: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50
):
    """Get all public projects for exploration (no auth required)"""
    query = {"is_public": True}
    if type and type != "all":
        query["type"] = type
    
    projects = await db.projects.find(query, {"_id": 0}).sort("clone_count", -1).to_list(limit)
    
    if search:
        search_lower = search.lower()
        projects = [p for p in projects if search_lower in p.get("name", "").lower() or search_lower in p.get("description", "").lower()]
    
    return [ProjectResponse(**{**p, "is_public": p.get("is_public", False), "author_name": p.get("author_name", "Anonymous"), "clone_count": p.get("clone_count", 0)}) for p in projects]

@api_router.get("/explore/{project_id}")
async def get_public_project(project_id: str):
    """Get a single public project (no auth required)"""
    project = await db.projects.find_one({"id": project_id, "is_public": True}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado o no es público")
    return ProjectResponse(**{**project, "is_public": project.get("is_public", False), "author_name": project.get("author_name", "Anonymous"), "clone_count": project.get("clone_count", 0)})

@api_router.post("/projects/{project_id}/clone")
async def clone_project(project_id: str, user: dict = Depends(get_current_user)):
    """Clone a public project to user's own projects"""
    # Find the original project (must be public)
    original = await db.projects.find_one({"id": project_id, "is_public": True})
    if not original:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado o no es público")
    
    # Create a clone
    new_project_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    
    cloned_project = {
        "id": new_project_id,
        "user_id": user["id"],
        "name": f"{original['name']} (Clone)",
        "type": original["type"],
        "description": f"Clonado de {original.get('author_name', 'Anonymous')}: {original.get('description', '')}",
        "html_code": original["html_code"],
        "css_code": original["css_code"],
        "js_code": original["js_code"],
        "is_public": False,
        "author_name": user["name"],
        "clone_count": 0,
        "created_at": now,
        "updated_at": now
    }
    
    await db.projects.insert_one(cloned_project)
    
    # Increment clone count on original
    await db.projects.update_one({"id": project_id}, {"$inc": {"clone_count": 1}})
    
    # Create notification for original project owner (if not cloning own project)
    if original["user_id"] != user["id"]:
        notification = {
            "id": str(uuid.uuid4()),
            "user_id": original["user_id"],
            "type": "clone",
            "message": f"{user['name']} clonó tu proyecto '{original['name']}'",
            "data": {
                "project_id": project_id,
                "project_name": original["name"],
                "cloner_name": user["name"],
                "cloner_id": user["id"]
            },
            "read": False,
            "created_at": now
        }
        await db.notifications.insert_one(notification)
    
    return ProjectResponse(**{k: v for k, v in cloned_project.items() if k != "_id"})

# ==================== CODE GENERATION ====================

@api_router.post("/projects/{project_id}/generate")
async def generate_code(project_id: str, data: CodeGenerateRequest, user: dict = Depends(get_current_user)):
    project = await db.projects.find_one({"id": project_id, "user_id": user["id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    
    try:
        llm_chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"robotica-code-{project_id}",
            system_message=f"""Eres un experto generador de código para {project['type']}.
Tu tarea es generar o modificar código HTML, CSS y JavaScript basándote en las instrucciones del usuario.

CÓDIGO ACTUAL:
HTML:
{project['html_code']}

CSS:
{project['css_code']}

JavaScript:
{project['js_code']}

INSTRUCCIONES IMPORTANTES:
1. Responde SIEMPRE en formato JSON válido con esta estructura exacta:
{{"html": "código HTML completo", "css": "código CSS completo", "js": "código JavaScript completo"}}
2. Incluye TODO el código, no solo las modificaciones.
3. El código debe ser funcional y completo.
4. NO incluyas explicaciones, SOLO el JSON."""
        )
        llm_chat.with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=data.prompt)
        response = await llm_chat.send_message(user_message)
        
        # Parse JSON response
        import json
        # Clean response - remove markdown code blocks if present
        clean_response = response.strip()
        if clean_response.startswith("```"):
            clean_response = clean_response.split("```")[1]
            if clean_response.startswith("json"):
                clean_response = clean_response[4:]
        clean_response = clean_response.strip()
        
        code_data = json.loads(clean_response)
        
        # Update project with generated code
        now = datetime.now(timezone.utc).isoformat()
        await db.projects.update_one(
            {"id": project_id},
            {"$set": {
                "html_code": code_data.get("html", project["html_code"]),
                "css_code": code_data.get("css", project["css_code"]),
                "js_code": code_data.get("js", project["js_code"]),
                "updated_at": now
            }}
        )
        
        updated = await db.projects.find_one({"id": project_id}, {"_id": 0})
        return ProjectResponse(**updated)
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON Parse Error: {e}")
        raise HTTPException(status_code=500, detail="Error al parsear la respuesta del AI")
    except Exception as e:
        logger.error(f"Code Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error al generar código: {str(e)}")

# ==================== VIDEO GENERATION ====================

@api_router.post("/videos/generate")
async def generate_video(data: VideoGenerateRequest, user: dict = Depends(get_current_user)):
    # Check and consume credits
    await consume_credits(user["id"], "video_generation", {"prompt": data.prompt, "duration": data.duration})
    
    try:
        video_gen = OpenAIVideoGeneration(api_key=EMERGENT_LLM_KEY)
        
        video_bytes = video_gen.text_to_video(
            prompt=data.prompt,
            model="sora-2",
            size=data.size,
            duration=data.duration,
            max_wait_time=600
        )
        
        if video_bytes:
            video_base64 = base64.b64encode(video_bytes).decode('utf-8')
            return {"video_base64": video_base64, "prompt": data.prompt, "duration": data.duration}
        else:
            raise HTTPException(status_code=500, detail="No video was generated")
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Video Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating video: {str(e)}")

# ==================== STREAMING CHAT ====================

@api_router.post("/chats/{chat_id}/stream")
async def stream_message(chat_id: str, data: StreamMessageRequest, user: dict = Depends(get_current_user)):
    chat = await db.chats.find_one({"id": chat_id, "user_id": user["id"]})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    
    # Check and consume credits for chat
    await consume_credits(user["id"], "chat_message", {"chat_id": chat_id})
    
    # Save user message
    user_msg_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_msg = {
        "id": user_msg_id,
        "chat_id": chat_id,
        "role": "user",
        "content": data.content,
        "created_at": now
    }
    await db.messages.insert_one(user_msg)
    
    # Get chat history
    history = await db.messages.find({"chat_id": chat_id}, {"_id": 0}).sort("created_at", 1).to_list(50)
    
    async def generate_stream():
        try:
            llm_chat = LlmChat(
                api_key=EMERGENT_LLM_KEY,
                session_id=f"robotica-stream-{chat_id}",
                system_message="""You are Robotica-AI, an advanced artificial intelligence assistant.
You are an expert in programming, web development, app and game creation.
Respond helpfully, clearly and concisely. Use markdown to format your responses.
When asked for code, provide complete and functional code."""
            )
            llm_chat.with_model("openai", "gpt-5.2")
            
            context = "\n".join([f"{'User' if m['role'] == 'user' else 'Assistant'}: {m['content']}" for m in history[-10:]])
            user_message = UserMessage(text=f"Recent history:\n{context}\n\nUser: {data.content}")
            
            response = await llm_chat.send_message(user_message)
            
            # Save AI response
            ai_msg_id = str(uuid.uuid4())
            ai_now = datetime.now(timezone.utc).isoformat()
            ai_msg = {
                "id": ai_msg_id,
                "chat_id": chat_id,
                "role": "assistant",
                "content": response,
                "created_at": ai_now
            }
            await db.messages.insert_one(ai_msg)
            
            # Update chat
            update_data = {"updated_at": ai_now}
            if chat["title"] == "Nuevo chat" or chat["title"] == "New chat":
                update_data["title"] = data.content[:50] + ("..." if len(data.content) > 50 else "")
            await db.chats.update_one({"id": chat_id}, {"$set": update_data})
            
            # Stream the response
            for char in response:
                yield f"data: {char}\n\n"
                await asyncio.sleep(0.01)
            
            yield f"data: [DONE]\n\n"
            
        except Exception as e:
            logger.error(f"Stream Error: {e}")
            yield f"data: Error: {str(e)}\n\n"
            yield f"data: [DONE]\n\n"
    
    return StreamingResponse(generate_stream(), media_type="text/event-stream")

# ==================== CODE TEMPLATES ====================

CODE_TEMPLATES = [
    {
        "id": "landing-page",
        "name": "Landing Page",
        "category": "websites",
        "description": "Modern landing page with hero section",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Landing Page</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <nav class="navbar">
        <div class="logo">MyBrand</div>
        <ul class="nav-links">
            <li><a href="#features">Features</a></li>
            <li><a href="#about">About</a></li>
            <li><a href="#contact">Contact</a></li>
        </ul>
    </nav>
    <section class="hero">
        <h1>Welcome to the Future</h1>
        <p>Build amazing things with our platform</p>
        <button class="cta-btn">Get Started</button>
    </section>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; }
.navbar { display: flex; justify-content: space-between; align-items: center; padding: 1rem 5%; background: #1a1a2e; color: white; }
.nav-links { display: flex; gap: 2rem; list-style: none; }
.nav-links a { color: white; text-decoration: none; }
.hero { min-height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-align: center; }
.hero h1 { font-size: 3.5rem; margin-bottom: 1rem; }
.hero p { font-size: 1.25rem; margin-bottom: 2rem; opacity: 0.9; }
.cta-btn { padding: 1rem 2.5rem; font-size: 1.1rem; border: none; border-radius: 50px; background: white; color: #764ba2; cursor: pointer; transition: transform 0.3s; }
.cta-btn:hover { transform: scale(1.05); }""",
        "js": """document.querySelector('.cta-btn').addEventListener('click', () => {
    alert('Welcome! Let\\'s get started!');
});"""
    },
    {
        "id": "todo-app",
        "name": "Todo App",
        "category": "apps",
        "description": "Simple todo list application",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Todo App</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <h1>My Tasks</h1>
        <div class="input-group">
            <input type="text" id="taskInput" placeholder="Add a new task...">
            <button id="addBtn">Add</button>
        </div>
        <ul id="taskList"></ul>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #f0f2f5; min-height: 100vh; display: flex; justify-content: center; padding: 2rem; }
.container { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); width: 100%; max-width: 500px; }
h1 { margin-bottom: 1.5rem; color: #333; }
.input-group { display: flex; gap: 0.5rem; margin-bottom: 1.5rem; }
input { flex: 1; padding: 0.75rem 1rem; border: 2px solid #e0e0e0; border-radius: 8px; font-size: 1rem; }
input:focus { outline: none; border-color: #667eea; }
button { padding: 0.75rem 1.5rem; background: #667eea; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; }
button:hover { background: #5a6fd6; }
ul { list-style: none; }
li { padding: 1rem; background: #f8f9fa; margin-bottom: 0.5rem; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
li.completed { text-decoration: line-through; opacity: 0.6; }
.delete-btn { background: #ff6b6b; padding: 0.5rem 1rem; }""",
        "js": """const taskInput = document.getElementById('taskInput');
const addBtn = document.getElementById('addBtn');
const taskList = document.getElementById('taskList');

let tasks = JSON.parse(localStorage.getItem('tasks')) || [];

function renderTasks() {
    taskList.innerHTML = tasks.map((task, i) => `
        <li class="${task.completed ? 'completed' : ''}" onclick="toggleTask(${i})">
            ${task.text}
            <button class="delete-btn" onclick="deleteTask(${i}, event)">Delete</button>
        </li>
    `).join('');
}

function addTask() {
    if (taskInput.value.trim()) {
        tasks.push({ text: taskInput.value, completed: false });
        localStorage.setItem('tasks', JSON.stringify(tasks));
        taskInput.value = '';
        renderTasks();
    }
}

function toggleTask(index) {
    tasks[index].completed = !tasks[index].completed;
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
}

function deleteTask(index, e) {
    e.stopPropagation();
    tasks.splice(index, 1);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
}

addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keypress', (e) => e.key === 'Enter' && addTask());
renderTasks();"""
    },
    {
        "id": "snake-game",
        "name": "Snake Game",
        "category": "games",
        "description": "Classic snake game with canvas",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Snake Game</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="game-container">
        <h1>Snake Game</h1>
        <div class="score">Score: <span id="score">0</span></div>
        <canvas id="gameCanvas" width="400" height="400"></canvas>
        <p class="instructions">Use arrow keys to move</p>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #1a1a2e; min-height: 100vh; display: flex; justify-content: center; align-items: center; }
.game-container { text-align: center; }
h1 { color: #22c55e; margin-bottom: 1rem; }
.score { color: white; font-size: 1.5rem; margin-bottom: 1rem; }
canvas { background: #16213e; border: 3px solid #22c55e; border-radius: 8px; }
.instructions { color: #666; margin-top: 1rem; }""",
        "js": """const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');

const gridSize = 20;
const tileCount = canvas.width / gridSize;

let snake = [{ x: 10, y: 10 }];
let food = { x: 15, y: 15 };
let dx = 0, dy = 0;
let score = 0;

function drawGame() {
    ctx.fillStyle = '#16213e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#22c55e';
    snake.forEach((segment, i) => {
        ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
    });
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(food.x * gridSize, food.y * gridSize, gridSize - 2, gridSize - 2);
}

function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) { resetGame(); return; }
    if (snake.some(s => s.x === head.x && s.y === head.y)) { resetGame(); return; }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreEl.textContent = score;
        food = { x: Math.floor(Math.random() * tileCount), y: Math.floor(Math.random() * tileCount) };
    } else { snake.pop(); }
}

function resetGame() { snake = [{ x: 10, y: 10 }]; dx = 0; dy = 0; score = 0; scoreEl.textContent = score; }

document.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp': if (dy !== 1) { dx = 0; dy = -1; } break;
        case 'ArrowDown': if (dy !== -1) { dx = 0; dy = 1; } break;
        case 'ArrowLeft': if (dx !== 1) { dx = -1; dy = 0; } break;
        case 'ArrowRight': if (dx !== -1) { dx = 1; dy = 0; } break;
    }
});

setInterval(() => { moveSnake(); drawGame(); }, 100);"""
    },
    {
        "id": "card-component",
        "name": "Card Component",
        "category": "components",
        "description": "Reusable card component with hover effects",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Card Component</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="cards-container">
        <div class="card">
            <div class="card-image">
                <img src="https://picsum.photos/300/200" alt="Card image">
            </div>
            <div class="card-content">
                <span class="card-tag">Featured</span>
                <h3 class="card-title">Amazing Card Title</h3>
                <p class="card-description">This is a beautiful card component with smooth hover animations.</p>
                <button class="card-btn">Learn More</button>
            </div>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #f0f2f5; min-height: 100vh; display: flex; justify-content: center; align-items: center; padding: 2rem; }
.cards-container { display: flex; gap: 2rem; flex-wrap: wrap; justify-content: center; }
.card { background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); width: 320px; transition: transform 0.3s, box-shadow 0.3s; }
.card:hover { transform: translateY(-8px); box-shadow: 0 12px 40px rgba(0,0,0,0.15); }
.card-image img { width: 100%; height: 200px; object-fit: cover; }
.card-content { padding: 1.5rem; }
.card-tag { display: inline-block; padding: 0.25rem 0.75rem; background: #667eea; color: white; border-radius: 20px; font-size: 0.75rem; margin-bottom: 0.75rem; }
.card-title { font-size: 1.25rem; margin-bottom: 0.5rem; color: #333; }
.card-description { color: #666; line-height: 1.6; margin-bottom: 1rem; }
.card-btn { width: 100%; padding: 0.75rem; background: #667eea; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 1rem; transition: background 0.3s; }
.card-btn:hover { background: #5a6fd6; }""",
        "js": """document.querySelectorAll('.card-btn').forEach(btn => {
    btn.addEventListener('click', () => { alert('Card clicked!'); });
});"""
    },
    {
        "id": "portfolio",
        "name": "Portfolio Template",
        "category": "websites",
        "description": "Personal portfolio website",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Portfolio</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <header>
        <nav>
            <div class="logo">JD</div>
            <ul>
                <li><a href="#about">About</a></li>
                <li><a href="#work">Work</a></li>
                <li><a href="#contact">Contact</a></li>
            </ul>
        </nav>
    </header>
    <section class="hero">
        <h1>Hi, I'm <span>John Doe</span></h1>
        <p>Full-Stack Developer & Designer</p>
        <a href="#work" class="btn">View My Work</a>
    </section>
    <section id="work" class="work">
        <h2>Featured Projects</h2>
        <div class="projects">
            <div class="project">Project 1</div>
            <div class="project">Project 2</div>
            <div class="project">Project 3</div>
        </div>
    </section>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #0a0a0a; color: white; }
nav { display: flex; justify-content: space-between; align-items: center; padding: 1.5rem 5%; position: fixed; width: 100%; background: rgba(10,10,10,0.9); backdrop-filter: blur(10px); z-index: 100; }
.logo { font-size: 1.5rem; font-weight: bold; color: #8b5cf6; }
nav ul { display: flex; gap: 2rem; list-style: none; }
nav a { color: white; text-decoration: none; transition: color 0.3s; }
nav a:hover { color: #8b5cf6; }
.hero { min-height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 0 2rem; }
.hero h1 { font-size: 4rem; margin-bottom: 1rem; }
.hero span { color: #8b5cf6; }
.hero p { font-size: 1.5rem; color: #888; margin-bottom: 2rem; }
.btn { padding: 1rem 2.5rem; background: #8b5cf6; color: white; text-decoration: none; border-radius: 50px; font-size: 1.1rem; transition: transform 0.3s, box-shadow 0.3s; }
.btn:hover { transform: scale(1.05); box-shadow: 0 0 30px rgba(139,92,246,0.5); }
.work { padding: 5rem 5%; }
.work h2 { font-size: 2.5rem; text-align: center; margin-bottom: 3rem; }
.projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; }
.project { background: #151515; padding: 3rem; border-radius: 12px; text-align: center; border: 1px solid #222; transition: border-color 0.3s; }
.project:hover { border-color: #8b5cf6; }""",
        "js": """document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        document.querySelector(this.getAttribute('href')).scrollIntoView({ behavior: 'smooth' });
    });
});"""
    },
    {
        "id": "calculator",
        "name": "Calculator",
        "category": "apps",
        "description": "Functional calculator with modern design",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Calculator</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="calculator">
        <div class="display" id="display">0</div>
        <div class="buttons">
            <button class="btn-clear" onclick="clearDisplay()">C</button>
            <button onclick="appendToDisplay('/')">/</button>
            <button onclick="appendToDisplay('*')">×</button>
            <button onclick="deleteLast()">←</button>
            <button onclick="appendToDisplay('7')">7</button>
            <button onclick="appendToDisplay('8')">8</button>
            <button onclick="appendToDisplay('9')">9</button>
            <button onclick="appendToDisplay('-')">-</button>
            <button onclick="appendToDisplay('4')">4</button>
            <button onclick="appendToDisplay('5')">5</button>
            <button onclick="appendToDisplay('6')">6</button>
            <button onclick="appendToDisplay('+')">+</button>
            <button onclick="appendToDisplay('1')">1</button>
            <button onclick="appendToDisplay('2')">2</button>
            <button onclick="appendToDisplay('3')">3</button>
            <button class="btn-equals" onclick="calculate()">=</button>
            <button class="btn-zero" onclick="appendToDisplay('0')">0</button>
            <button onclick="appendToDisplay('.')">.</button>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1a1a2e, #16213e); min-height: 100vh; display: flex; justify-content: center; align-items: center; }
.calculator { background: #1e1e2e; border-radius: 20px; padding: 1.5rem; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
.display { background: #2d2d44; color: #22c55e; font-size: 2.5rem; padding: 1rem 1.5rem; border-radius: 12px; text-align: right; margin-bottom: 1rem; min-height: 70px; display: flex; align-items: center; justify-content: flex-end; font-family: monospace; }
.buttons { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.75rem; }
button { padding: 1.25rem; font-size: 1.5rem; border: none; border-radius: 12px; cursor: pointer; background: #2d2d44; color: white; transition: all 0.2s; }
button:hover { background: #3d3d54; transform: scale(1.05); }
button:active { transform: scale(0.95); }
.btn-clear { background: #ef4444; }
.btn-clear:hover { background: #dc2626; }
.btn-equals { background: #22c55e; grid-row: span 2; }
.btn-equals:hover { background: #16a34a; }
.btn-zero { grid-column: span 2; }""",
        "js": """let display = document.getElementById('display');
let currentValue = '0';

function updateDisplay() { display.textContent = currentValue; }

function appendToDisplay(value) {
    if (currentValue === '0' && value !== '.') { currentValue = value; }
    else { currentValue += value; }
    updateDisplay();
}

function clearDisplay() { currentValue = '0'; updateDisplay(); }

function deleteLast() {
    currentValue = currentValue.slice(0, -1) || '0';
    updateDisplay();
}

function calculate() {
    try {
        currentValue = eval(currentValue).toString();
        if (currentValue === 'Infinity' || currentValue === 'NaN') currentValue = 'Error';
    } catch (e) { currentValue = 'Error'; }
    updateDisplay();
}

document.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9' || ['+', '-', '*', '/', '.'].includes(e.key)) appendToDisplay(e.key);
    else if (e.key === 'Enter') calculate();
    else if (e.key === 'Escape') clearDisplay();
    else if (e.key === 'Backspace') deleteLast();
});"""
    },
    {
        "id": "pong-game",
        "name": "Pong Game",
        "category": "games",
        "description": "Classic Pong game for two players",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pong Game</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="game-container">
        <h1>Pong</h1>
        <div class="scores">
            <span id="score1">0</span> - <span id="score2">0</span>
        </div>
        <canvas id="gameCanvas" width="600" height="400"></canvas>
        <p class="controls">Player 1: W/S | Player 2: Up/Down</p>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #0a0a0a; min-height: 100vh; display: flex; justify-content: center; align-items: center; }
.game-container { text-align: center; }
h1 { color: white; font-size: 2rem; margin-bottom: 0.5rem; }
.scores { color: #22c55e; font-size: 2rem; margin-bottom: 1rem; font-family: monospace; }
canvas { background: #111; border: 2px solid #333; border-radius: 8px; }
.controls { color: #666; margin-top: 1rem; font-size: 0.875rem; }""",
        "js": """const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const paddleHeight = 80, paddleWidth = 10, ballSize = 10;
let paddle1Y = canvas.height/2 - paddleHeight/2, paddle2Y = canvas.height/2 - paddleHeight/2;
let ballX = canvas.width/2, ballY = canvas.height/2, ballSpeedX = 5, ballSpeedY = 3;
let score1 = 0, score2 = 0;
const keys = {};

document.addEventListener('keydown', e => keys[e.key] = true);
document.addEventListener('keyup', e => keys[e.key] = false);

function update() {
    if (keys['w'] && paddle1Y > 0) paddle1Y -= 6;
    if (keys['s'] && paddle1Y < canvas.height - paddleHeight) paddle1Y += 6;
    if (keys['ArrowUp'] && paddle2Y > 0) paddle2Y -= 6;
    if (keys['ArrowDown'] && paddle2Y < canvas.height - paddleHeight) paddle2Y += 6;
    
    ballX += ballSpeedX; ballY += ballSpeedY;
    if (ballY <= 0 || ballY >= canvas.height - ballSize) ballSpeedY = -ballSpeedY;
    
    if (ballX <= paddleWidth + 10 && ballY > paddle1Y && ballY < paddle1Y + paddleHeight) ballSpeedX = Math.abs(ballSpeedX);
    if (ballX >= canvas.width - paddleWidth - 20 && ballY > paddle2Y && ballY < paddle2Y + paddleHeight) ballSpeedX = -Math.abs(ballSpeedX);
    
    if (ballX < 0) { score2++; resetBall(); }
    if (ballX > canvas.width) { score1++; resetBall(); }
    
    document.getElementById('score1').textContent = score1;
    document.getElementById('score2').textContent = score2;
}

function resetBall() { ballX = canvas.width/2; ballY = canvas.height/2; ballSpeedX = -ballSpeedX; }

function draw() {
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setLineDash([10, 10]); ctx.strokeStyle = '#333'; ctx.beginPath();
    ctx.moveTo(canvas.width/2, 0); ctx.lineTo(canvas.width/2, canvas.height); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(10, paddle1Y, paddleWidth, paddleHeight);
    ctx.fillRect(canvas.width - paddleWidth - 10, paddle2Y, paddleWidth, paddleHeight);
    ctx.fillStyle = 'white'; ctx.beginPath();
    ctx.arc(ballX, ballY, ballSize, 0, Math.PI*2); ctx.fill();
}

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
gameLoop();"""
    },
    {
        "id": "weather-widget",
        "name": "Weather Widget",
        "category": "components",
        "description": "Beautiful weather display widget",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Weather Widget</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="weather-widget">
        <div class="location">
            <h2 id="city">San Francisco</h2>
            <p id="date">Loading...</p>
        </div>
        <div class="weather-icon">☀️</div>
        <div class="temperature">
            <span id="temp">72</span>°F
        </div>
        <div class="description" id="desc">Sunny</div>
        <div class="details">
            <div class="detail">
                <span class="label">Humidity</span>
                <span class="value" id="humidity">45%</span>
            </div>
            <div class="detail">
                <span class="label">Wind</span>
                <span class="value" id="wind">12 mph</span>
            </div>
            <div class="detail">
                <span class="label">Feels like</span>
                <span class="value" id="feels">70°F</span>
            </div>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh; display: flex; justify-content: center; align-items: center; }
.weather-widget { background: rgba(255,255,255,0.15); backdrop-filter: blur(10px); border-radius: 24px; padding: 2rem; width: 320px; color: white; text-align: center; box-shadow: 0 8px 32px rgba(0,0,0,0.2); }
.location h2 { font-size: 1.5rem; margin-bottom: 0.25rem; }
.location p { opacity: 0.8; font-size: 0.875rem; }
.weather-icon { font-size: 5rem; margin: 1.5rem 0; }
.temperature { font-size: 4rem; font-weight: 300; }
.description { font-size: 1.25rem; opacity: 0.9; margin-bottom: 1.5rem; }
.details { display: flex; justify-content: space-between; padding-top: 1.5rem; border-top: 1px solid rgba(255,255,255,0.2); }
.detail { text-align: center; }
.label { display: block; font-size: 0.75rem; opacity: 0.7; margin-bottom: 0.25rem; }
.value { font-weight: 600; }""",
        "js": """const date = new Date();
const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
document.getElementById('date').textContent = date.toLocaleDateString('en-US', options);

// Simulated weather data
const weatherData = [
    { city: 'San Francisco', temp: 72, desc: 'Sunny', icon: '☀️', humidity: '45%', wind: '12 mph', feels: '70°F' },
    { city: 'New York', temp: 58, desc: 'Cloudy', icon: '☁️', humidity: '65%', wind: '8 mph', feels: '55°F' },
    { city: 'Miami', temp: 85, desc: 'Hot', icon: '🌴', humidity: '75%', wind: '5 mph', feels: '90°F' }
];

let currentIndex = 0;

function updateWeather() {
    const data = weatherData[currentIndex];
    document.getElementById('city').textContent = data.city;
    document.getElementById('temp').textContent = data.temp;
    document.getElementById('desc').textContent = data.desc;
    document.querySelector('.weather-icon').textContent = data.icon;
    document.getElementById('humidity').textContent = data.humidity;
    document.getElementById('wind').textContent = data.wind;
    document.getElementById('feels').textContent = data.feels;
}

document.querySelector('.weather-widget').addEventListener('click', () => {
    currentIndex = (currentIndex + 1) % weatherData.length;
    updateWeather();
});

updateWeather();"""
    },
    {
        "id": "login-form",
        "name": "Login Form",
        "category": "components",
        "description": "Modern login form with validation",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Form</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="login-container">
        <div class="login-card">
            <div class="logo">🔐</div>
            <h1>Welcome Back</h1>
            <p class="subtitle">Sign in to your account</p>
            <form id="loginForm">
                <div class="input-group">
                    <input type="email" id="email" required>
                    <label for="email">Email</label>
                </div>
                <div class="input-group">
                    <input type="password" id="password" required>
                    <label for="password">Password</label>
                </div>
                <div class="options">
                    <label class="remember"><input type="checkbox"> Remember me</label>
                    <a href="#" class="forgot">Forgot password?</a>
                </div>
                <button type="submit" class="login-btn">Sign In</button>
            </form>
            <p class="signup">Don't have an account? <a href="#">Sign up</a></p>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #0a0a0a, #1a1a2e); min-height: 100vh; display: flex; justify-content: center; align-items: center; }
.login-container { width: 100%; max-width: 420px; padding: 1rem; }
.login-card { background: #121217; border-radius: 20px; padding: 2.5rem; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
.logo { font-size: 3rem; text-align: center; margin-bottom: 1rem; }
h1 { color: white; text-align: center; font-size: 1.75rem; margin-bottom: 0.5rem; }
.subtitle { color: #666; text-align: center; margin-bottom: 2rem; }
.input-group { position: relative; margin-bottom: 1.5rem; }
.input-group input { width: 100%; padding: 1rem; background: #1e1e24; border: 2px solid #27272a; border-radius: 12px; color: white; font-size: 1rem; transition: border-color 0.3s; }
.input-group input:focus { outline: none; border-color: #8b5cf6; }
.input-group label { position: absolute; left: 1rem; top: 50%; transform: translateY(-50%); color: #666; pointer-events: none; transition: all 0.3s; }
.input-group input:focus + label, .input-group input:valid + label { top: 0; font-size: 0.75rem; background: #121217; padding: 0 0.5rem; color: #8b5cf6; }
.options { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; font-size: 0.875rem; }
.remember { color: #888; display: flex; align-items: center; gap: 0.5rem; cursor: pointer; }
.forgot { color: #8b5cf6; text-decoration: none; }
.login-btn { width: 100%; padding: 1rem; background: #8b5cf6; color: white; border: none; border-radius: 12px; font-size: 1rem; cursor: pointer; transition: all 0.3s; }
.login-btn:hover { background: #7c3aed; transform: translateY(-2px); box-shadow: 0 10px 30px rgba(139,92,246,0.4); }
.signup { text-align: center; color: #666; margin-top: 1.5rem; font-size: 0.875rem; }
.signup a { color: #8b5cf6; text-decoration: none; }""",
        "js": """document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    // Simple validation
    if (email && password.length >= 6) {
        alert('Login successful! Welcome back.');
    } else {
        alert('Please enter a valid email and password (min 6 characters).');
    }
});"""
    },
    {
        "id": "ecommerce-product",
        "name": "Product Card",
        "category": "websites",
        "description": "E-commerce product display card",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Product Card</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="product-grid">
        <div class="product-card">
            <div class="product-badge">New</div>
            <div class="product-image">
                <img src="https://picsum.photos/300/300" alt="Product">
                <div class="quick-actions">
                    <button class="action-btn" title="Add to wishlist">❤️</button>
                    <button class="action-btn" title="Quick view">👁️</button>
                </div>
            </div>
            <div class="product-info">
                <span class="category">Electronics</span>
                <h3 class="product-name">Wireless Headphones Pro</h3>
                <div class="rating">⭐⭐⭐⭐⭐ <span>(128 reviews)</span></div>
                <div class="price">
                    <span class="current">$199.99</span>
                    <span class="original">$249.99</span>
                </div>
                <button class="add-to-cart">Add to Cart</button>
            </div>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #f5f5f5; min-height: 100vh; display: flex; justify-content: center; align-items: center; padding: 2rem; }
.product-grid { display: flex; gap: 2rem; flex-wrap: wrap; justify-content: center; }
.product-card { background: white; border-radius: 16px; overflow: hidden; width: 300px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); transition: transform 0.3s, box-shadow 0.3s; position: relative; }
.product-card:hover { transform: translateY(-8px); box-shadow: 0 12px 40px rgba(0,0,0,0.12); }
.product-badge { position: absolute; top: 1rem; left: 1rem; background: #22c55e; color: white; padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.75rem; font-weight: 600; z-index: 10; }
.product-image { position: relative; overflow: hidden; }
.product-image img { width: 100%; height: 280px; object-fit: cover; transition: transform 0.5s; }
.product-card:hover .product-image img { transform: scale(1.1); }
.quick-actions { position: absolute; right: 1rem; top: 1rem; display: flex; flex-direction: column; gap: 0.5rem; opacity: 0; transform: translateX(20px); transition: all 0.3s; }
.product-card:hover .quick-actions { opacity: 1; transform: translateX(0); }
.action-btn { width: 40px; height: 40px; border-radius: 50%; border: none; background: white; cursor: pointer; font-size: 1rem; box-shadow: 0 2px 10px rgba(0,0,0,0.1); transition: transform 0.2s; }
.action-btn:hover { transform: scale(1.1); }
.product-info { padding: 1.5rem; }
.category { color: #8b5cf6; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; }
.product-name { font-size: 1.125rem; margin: 0.5rem 0; color: #333; }
.rating { font-size: 0.875rem; margin-bottom: 0.75rem; }
.rating span { color: #888; }
.price { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
.current { font-size: 1.5rem; font-weight: 700; color: #333; }
.original { font-size: 1rem; color: #999; text-decoration: line-through; }
.add-to-cart { width: 100%; padding: 0.875rem; background: #8b5cf6; color: white; border: none; border-radius: 8px; font-size: 1rem; font-weight: 600; cursor: pointer; transition: all 0.3s; }
.add-to-cart:hover { background: #7c3aed; }""",
        "js": """document.querySelector('.add-to-cart').addEventListener('click', function() {
    this.textContent = '✓ Added to Cart';
    this.style.background = '#22c55e';
    setTimeout(() => {
        this.textContent = 'Add to Cart';
        this.style.background = '#8b5cf6';
    }, 2000);
});

document.querySelectorAll('.action-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        this.style.transform = 'scale(1.2)';
        setTimeout(() => this.style.transform = 'scale(1)', 200);
    });
});"""
    },
    {
        "id": "memory-game",
        "name": "Memory Game",
        "category": "games",
        "description": "Card matching memory game",
        "html": """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Memory Game</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="game-container">
        <h1>Memory Game</h1>
        <div class="stats">
            <div>Moves: <span id="moves">0</span></div>
            <button id="restart">Restart</button>
        </div>
        <div class="game-board" id="gameBoard"></div>
    </div>
    <script src="script.js"></script>
</body>
</html>""",
        "css": """* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #667eea, #764ba2); min-height: 100vh; display: flex; justify-content: center; align-items: center; padding: 1rem; }
.game-container { text-align: center; }
h1 { color: white; margin-bottom: 1rem; }
.stats { display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.1); padding: 0.75rem 1.5rem; border-radius: 10px; margin-bottom: 1rem; color: white; }
#restart { padding: 0.5rem 1rem; background: white; color: #667eea; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; }
.game-board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.75rem; max-width: 400px; }
.card { width: 80px; height: 80px; background: #1e1e2e; border-radius: 10px; cursor: pointer; display: flex; justify-content: center; align-items: center; font-size: 2rem; transition: transform 0.3s, background 0.3s; }
.card:hover { transform: scale(1.05); }
.card.flipped { background: white; transform: rotateY(180deg); }
.card.matched { background: #22c55e; pointer-events: none; }
.card .front { display: none; }
.card.flipped .front { display: block; }""",
        "js": """const emojis = ['🎮', '🎲', '🎯', '🎪', '🎨', '🎭', '🎪', '🎯'];
const gameBoard = document.getElementById('gameBoard');
const movesEl = document.getElementById('moves');
let cards = [...emojis, ...emojis];
let flippedCards = [];
let matchedPairs = 0;
let moves = 0;

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function createBoard() {
    gameBoard.innerHTML = '';
    shuffle(cards);
    cards.forEach((emoji, index) => {
        const card = document.createElement('div');
        card.classList.add('card');
        card.dataset.index = index;
        card.innerHTML = '<span class="front">' + emoji + '</span>';
        card.addEventListener('click', flipCard);
        gameBoard.appendChild(card);
    });
}

function flipCard() {
    if (flippedCards.length === 2 || this.classList.contains('flipped')) return;
    this.classList.add('flipped');
    flippedCards.push(this);
    
    if (flippedCards.length === 2) {
        moves++;
        movesEl.textContent = moves;
        checkMatch();
    }
}

function checkMatch() {
    const [card1, card2] = flippedCards;
    const match = card1.innerHTML === card2.innerHTML;
    
    if (match) {
        card1.classList.add('matched');
        card2.classList.add('matched');
        matchedPairs++;
        flippedCards = [];
        if (matchedPairs === 8) setTimeout(() => alert('You won in ' + moves + ' moves!'), 300);
    } else {
        setTimeout(() => {
            card1.classList.remove('flipped');
            card2.classList.remove('flipped');
            flippedCards = [];
        }, 1000);
    }
}

document.getElementById('restart').addEventListener('click', () => {
    matchedPairs = 0;
    moves = 0;
    movesEl.textContent = 0;
    flippedCards = [];
    createBoard();
});

createBoard();"""
    }
]

@api_router.get("/templates")
async def get_templates():
    return CODE_TEMPLATES

@api_router.get("/templates/{template_id}")
async def get_template(template_id: str):
    template = next((t for t in CODE_TEMPLATES if t["id"] == template_id), None)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

# ==================== AUDIO GENERATION (TTS) ====================

@api_router.post("/audio/generate")
async def generate_audio(data: AudioGenerateRequest, user: dict = Depends(get_current_user)):
    # Check and consume credits
    await consume_credits(user["id"], "audio_generation", {"text_length": len(data.text), "voice": data.voice})
    
    try:
        if len(data.text) > 4096:
            raise HTTPException(status_code=400, detail="Text too long. Maximum 4096 characters.")
        
        tts = OpenAITextToSpeech(api_key=EMERGENT_LLM_KEY)
        
        audio_bytes = await tts.generate_speech(
            text=data.text,
            model=data.model,
            voice=data.voice,
            speed=data.speed,
            response_format="mp3"
        )
        
        if audio_bytes:
            audio_base64 = base64.b64encode(audio_bytes).decode('utf-8')
            return {"audio_base64": audio_base64, "text": data.text[:100], "voice": data.voice}
        else:
            raise HTTPException(status_code=500, detail="No audio was generated")
    
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Audio Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating audio: {str(e)}")

@api_router.get("/audio/voices")
async def get_available_voices():
    return {
        "voices": [
            {"id": "alloy", "name": "Alloy", "description": "Neutral, balanced"},
            {"id": "ash", "name": "Ash", "description": "Clear, articulate"},
            {"id": "coral", "name": "Coral", "description": "Warm, friendly"},
            {"id": "echo", "name": "Echo", "description": "Smooth, calm"},
            {"id": "fable", "name": "Fable", "description": "Expressive, storytelling"},
            {"id": "nova", "name": "Nova", "description": "Energetic, upbeat"},
            {"id": "onyx", "name": "Onyx", "description": "Deep, authoritative"},
            {"id": "sage", "name": "Sage", "description": "Wise, measured"},
            {"id": "shimmer", "name": "Shimmer", "description": "Bright, cheerful"}
        ],
        "models": [
            {"id": "tts-1", "name": "Standard", "description": "Fast generation"},
            {"id": "tts-1-hd", "name": "HD Quality", "description": "Higher quality audio"}
        ]
    }

# ==================== 3D MODEL GENERATION ====================

FAL_API_KEY = os.environ.get('FAL_API_KEY', '')

@api_router.post("/models3d/generate")
async def generate_3d_model(data: Model3DGenerateRequest, user: dict = Depends(get_current_user)):
    if not FAL_API_KEY:
        # Return placeholder if no API key
        return {
            "status": "placeholder",
            "message": "3D generation requires FAL_API_KEY. Add it to enable full 3D generation.",
            "prompt": data.prompt,
            "preview_url": None
        }
    
    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            # Call fal.ai Hyper3D/Rodin API
            response = await client.post(
                "https://queue.fal.run/fal-ai/hyper3d/rodin",
                headers={
                    "Authorization": f"Key {FAL_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "prompt": data.prompt,
                    "output_format": data.format
                }
            )
            
            if response.status_code == 200:
                result = response.json()
                return {
                    "status": "success",
                    "model_url": result.get("model_url") or result.get("output"),
                    "preview_url": result.get("preview_url"),
                    "prompt": data.prompt,
                    "format": data.format
                }
            else:
                raise HTTPException(status_code=response.status_code, detail="Error from 3D API")
                
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="3D generation timed out. Try again.")
    except Exception as e:
        logger.error(f"3D Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating 3D model: {str(e)}")

# ==================== IMAGE GENERATION ====================

@api_router.post("/images/generate")
async def generate_image(data: ImageGenerateRequest, user: dict = Depends(get_current_user)):
    # Check and consume credits
    await consume_credits(user["id"], "image_generation", {"prompt": data.prompt})
    
    try:
        image_gen = OpenAIImageGeneration(api_key=EMERGENT_LLM_KEY)
        
        images = await image_gen.generate_images(
            prompt=data.prompt,
            model="gpt-image-1",
            number_of_images=1
        )
        
        if images and len(images) > 0:
            image_base64 = base64.b64encode(images[0]).decode('utf-8')
            return {"image_base64": image_base64, "prompt": data.prompt}
        else:
            raise HTTPException(status_code=500, detail="No image was generated")
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Image Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating image: {str(e)}")

# ==================== NOTIFICATIONS ====================

@api_router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(user: dict = Depends(get_current_user), limit: int = 50):
    """Get user notifications"""
    notifications = await db.notifications.find(
        {"user_id": user["id"]}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(limit)
    return [NotificationResponse(**n) for n in notifications]

@api_router.get("/notifications/unread-count")
async def get_unread_count(user: dict = Depends(get_current_user)):
    """Get count of unread notifications"""
    count = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"unread_count": count}

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: dict = Depends(get_current_user)):
    """Mark a notification as read"""
    result = await db.notifications.update_one(
        {"id": notification_id, "user_id": user["id"]},
        {"$set": {"read": True}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    return {"message": "Notificación marcada como leída"}

@api_router.put("/notifications/read-all")
async def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    """Mark all notifications as read"""
    await db.notifications.update_many(
        {"user_id": user["id"], "read": False},
        {"$set": {"read": True}}
    )
    return {"message": "Todas las notificaciones marcadas como leídas"}

@api_router.delete("/notifications/{notification_id}")
async def delete_notification(notification_id: str, user: dict = Depends(get_current_user)):
    """Delete a notification"""
    result = await db.notifications.delete_one({"id": notification_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notificación no encontrada")
    return {"message": "Notificación eliminada"}

# ==================== PAYMENTS / SUBSCRIPTIONS ====================

@api_router.get("/pricing")
async def get_pricing_plans():
    """Get all pricing plans and credit packages"""
    return {
        "plans": PRICING_PLANS,
        "credit_packages": CREDIT_PACKAGES
    }

@api_router.get("/credit-packages")
async def get_credit_packages():
    """Get available credit packages for purchase"""
    return {"packages": CREDIT_PACKAGES}

@api_router.get("/subscription")
async def get_user_subscription(user: dict = Depends(get_current_user)):
    """Get user's current subscription"""
    subscription = await db.subscriptions.find_one({"user_id": user["id"]}, {"_id": 0})
    
    if not subscription:
        # Return free plan by default
        return UserSubscription(
            plan_id="free",
            plan_name="Free",
            credits=35,
            credits_used=0,
            expires_at=None
        )
    
    return UserSubscription(**subscription)

class CreditPackageRequest(BaseModel):
    package_id: str
    origin_url: str

@api_router.post("/checkout/credits")
async def purchase_credits(request: Request, data: CreditPackageRequest, user: dict = Depends(get_current_user)):
    """Purchase extra credits (one-time, never expire)"""
    package_id = data.package_id
    origin_url = data.origin_url
    
    if package_id not in CREDIT_PACKAGES:
        raise HTTPException(status_code=400, detail="Paquete de créditos inválido")
    
    package = CREDIT_PACKAGES[package_id]
    
    # Initialize Stripe
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    success_url = f"{origin_url}/pricing?credits_session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}/pricing"
    
    checkout_request = CheckoutSessionRequest(
        amount=float(package["price"]),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["id"],
            "user_email": user["email"],
            "type": "credits",
            "package_id": package_id,
            "credits": str(package["credits"])
        },
        payment_methods=["card"]
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create transaction record
    transaction = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_email": user["email"],
        "type": "credits",
        "package_id": package_id,
        "credits": package["credits"],
        "amount": float(package["price"]),
        "currency": "usd",
        "session_id": session.session_id,
        "status": "pending",
        "payment_status": "initiated",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payment_transactions.insert_one(transaction)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/checkout/credits/status/{session_id}")
async def get_credits_purchase_status(request: Request, session_id: str, user: dict = Depends(get_current_user)):
    """Check credit purchase status and add credits if paid"""
    transaction = await db.payment_transactions.find_one({"session_id": session_id, "user_id": user["id"], "type": "credits"})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transacción no encontrada")
    
    if transaction.get("payment_status") == "paid":
        return {
            "status": "complete",
            "payment_status": "paid",
            "credits_added": transaction["credits"],
            "message": "Créditos ya añadidos"
        }
    
    # Check with Stripe
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    try:
        status = await stripe_checkout.get_checkout_status(session_id)
        
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"status": status.status, "payment_status": status.payment_status}}
        )
        
        if status.payment_status == "paid":
            # Add bonus credits to user
            await db.subscriptions.update_one(
                {"user_id": user["id"]},
                {"$inc": {"bonus_credits": transaction["credits"]}},
                upsert=True
            )
            
            return {
                "status": status.status,
                "payment_status": status.payment_status,
                "credits_added": transaction["credits"],
                "message": f"¡{transaction['credits']} créditos añadidos a tu cuenta!"
            }
        
        return {
            "status": status.status,
            "payment_status": status.payment_status
        }
    except Exception as e:
        logger.error(f"Error checking credits status: {e}")
        raise HTTPException(status_code=500, detail="Error verificando estado del pago")

@api_router.post("/checkout")
async def create_checkout_session(request: Request, data: CheckoutRequest, user: dict = Depends(get_current_user)):
    """Create a Stripe checkout session for a plan"""
    plan_id = data.plan_id
    origin_url = data.origin_url
    
    if plan_id not in PRICING_PLANS:
        raise HTTPException(status_code=400, detail="Plan inválido")
    
    plan = PRICING_PLANS[plan_id]
    
    if plan["price"] == 0:
        raise HTTPException(status_code=400, detail="El plan gratuito no requiere pago")
    
    # Initialize Stripe
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    success_url = f"{origin_url}/pricing?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}/pricing"
    
    checkout_request = CheckoutSessionRequest(
        amount=float(plan["price"]),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["id"],
            "user_email": user["email"],
            "plan_id": plan_id,
            "plan_name": plan["name"]
        },
        payment_methods=["card"]  # Accept both card and crypto (USDC/stablecoins)
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    transaction = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_email": user["email"],
        "plan_id": plan_id,
        "amount": float(plan["price"]),
        "currency": "usd",
        "session_id": session.session_id,
        "status": "pending",
        "payment_status": "initiated",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payment_transactions.insert_one(transaction)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/checkout/status/{session_id}")
async def get_checkout_status(request: Request, session_id: str, user: dict = Depends(get_current_user)):
    """Get checkout session status and update subscription if paid"""
    # Find transaction
    transaction = await db.payment_transactions.find_one({"session_id": session_id, "user_id": user["id"]})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transacción no encontrada")
    
    # If already processed, return current status
    if transaction.get("payment_status") == "paid":
        return {
            "status": "complete",
            "payment_status": "paid",
            "plan_id": transaction["plan_id"],
            "message": "Pago ya procesado"
        }
    
    # Initialize Stripe and check status
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    try:
        status = await stripe_checkout.get_checkout_status(session_id)
        
        # Update transaction status
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"status": status.status, "payment_status": status.payment_status}}
        )
        
        # If paid, activate subscription
        if status.payment_status == "paid":
            plan = PRICING_PLANS[transaction["plan_id"]]
            now = datetime.now(timezone.utc)
            
            # Calculate expiration (30 days from now)
            from datetime import timedelta
            expires_at = (now + timedelta(days=30)).isoformat()
            
            subscription = {
                "user_id": user["id"],
                "plan_id": transaction["plan_id"],
                "plan_name": plan["name"],
                "credits": plan["credits"],
                "credits_used": 0,
                "expires_at": expires_at,
                "updated_at": now.isoformat()
            }
            
            # Upsert subscription
            await db.subscriptions.update_one(
                {"user_id": user["id"]},
                {"$set": subscription},
                upsert=True
            )
            
            # Reward referrer with 25 credits if applicable
            await reward_referrer(user["id"], plan["name"])
            
            return {
                "status": status.status,
                "payment_status": status.payment_status,
                "plan_id": transaction["plan_id"],
                "plan_name": plan["name"],
                "message": "¡Suscripción activada exitosamente!"
            }
        
        return {
            "status": status.status,
            "payment_status": status.payment_status,
            "plan_id": transaction["plan_id"]
        }
        
    except Exception as e:
        logger.error(f"Error checking checkout status: {e}")
        raise HTTPException(status_code=500, detail="Error verificando estado del pago")

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    try:
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        
        host_url = str(request.base_url).rstrip('/')
        webhook_url = f"{host_url}/api/webhook/stripe"
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        if webhook_response.payment_status == "paid":
            # Find and update transaction
            transaction = await db.payment_transactions.find_one({"session_id": webhook_response.session_id})
            if transaction and transaction.get("payment_status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": webhook_response.session_id},
                    {"$set": {"status": "complete", "payment_status": "paid"}}
                )
                
                # Activate subscription
                plan = PRICING_PLANS.get(transaction["plan_id"])
                if plan:
                    from datetime import timedelta
                    now = datetime.now(timezone.utc)
                    expires_at = (now + timedelta(days=30)).isoformat()
                    
                    await db.subscriptions.update_one(
                        {"user_id": transaction["user_id"]},
                        {"$set": {
                            "plan_id": transaction["plan_id"],
                            "plan_name": plan["name"],
                            "credits": plan["credits"],
                            "credits_used": 0,
                            "expires_at": expires_at,
                            "updated_at": now.isoformat()
                        }},
                        upsert=True
                    )
        
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"status": "error", "message": str(e)}

@api_router.get("/payments/history")
async def get_payment_history(user: dict = Depends(get_current_user)):
    """Get user's payment history"""
    transactions = await db.payment_transactions.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return {"transactions": transactions}

# ==================== PAYPAL PAYMENT ENDPOINTS ====================

class PayPalOrderRequest(BaseModel):
    plan_id: Optional[str] = None
    package_id: Optional[str] = None
    return_url: str
    cancel_url: str

@api_router.post("/paypal/create-order")
async def create_paypal_order(data: PayPalOrderRequest, user: dict = Depends(get_current_user)):
    """Create a PayPal order for subscription or credits"""
    if not PAYPAL_CLIENT_ID:
        raise HTTPException(status_code=500, detail="PayPal no configurado")
    
    # Determine the purchase details
    if data.plan_id:
        plan = PRICING_PLANS.get(data.plan_id)
        if not plan:
            raise HTTPException(status_code=400, detail="Plan no encontrado")
        if plan["price"] == 0:
            raise HTTPException(status_code=400, detail="El plan gratuito no requiere pago")
        amount = plan["price"]
        description = f"Robotica-AI {plan['name']} Plan - Monthly Subscription"
        item_type = "subscription"
        item_id = data.plan_id
    elif data.package_id:
        package = CREDIT_PACKAGES.get(data.package_id)
        if not package:
            raise HTTPException(status_code=400, detail="Paquete no encontrado")
        amount = package["price"]
        description = f"Robotica-AI {package['credits']} Credits Pack"
        item_type = "credits"
        item_id = data.package_id
    else:
        raise HTTPException(status_code=400, detail="Debe especificar plan_id o package_id")
    
    # Create PayPal payment
    payment = paypalrestsdk.Payment({
        "intent": "sale",
        "payer": {
            "payment_method": "paypal"
        },
        "redirect_urls": {
            "return_url": data.return_url,
            "cancel_url": data.cancel_url
        },
        "transactions": [{
            "item_list": {
                "items": [{
                    "name": description,
                    "sku": item_id,
                    "price": str(amount),
                    "currency": "USD",
                    "quantity": 1
                }]
            },
            "amount": {
                "total": str(amount),
                "currency": "USD"
            },
            "description": description
        }]
    })
    
    if payment.create():
        # Store transaction
        transaction = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "payment_id": payment.id,
            "type": item_type,
            "plan_id": data.plan_id if data.plan_id else None,
            "package_id": data.package_id if data.package_id else None,
            "amount": amount,
            "provider": "paypal",
            "status": "created",
            "payment_status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.payment_transactions.insert_one(transaction)
        
        # Get approval URL
        for link in payment.links:
            if link.rel == "approval_url":
                return {
                    "payment_id": payment.id,
                    "approval_url": link.href
                }
        
        raise HTTPException(status_code=500, detail="No se encontró URL de aprobación")
    else:
        logger.error(f"PayPal error: {payment.error}")
        raise HTTPException(status_code=500, detail=f"Error de PayPal: {payment.error}")

@api_router.post("/paypal/execute")
async def execute_paypal_payment(payment_id: str, payer_id: str, user: dict = Depends(get_current_user)):
    """Execute a PayPal payment after user approval"""
    if not PAYPAL_CLIENT_ID:
        raise HTTPException(status_code=500, detail="PayPal no configurado")
    
    # Find transaction
    transaction = await db.payment_transactions.find_one({
        "payment_id": payment_id,
        "user_id": user["id"],
        "provider": "paypal"
    })
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transacción no encontrada")
    
    # Execute payment
    payment = paypalrestsdk.Payment.find(payment_id)
    
    if payment.execute({"payer_id": payer_id}):
        # Update transaction
        await db.payment_transactions.update_one(
            {"payment_id": payment_id},
            {"$set": {"status": "complete", "payment_status": "paid", "payer_id": payer_id}}
        )
        
        # Process based on type
        if transaction["type"] == "subscription":
            plan = PRICING_PLANS.get(transaction["plan_id"])
            if plan:
                from datetime import timedelta
                now = datetime.now(timezone.utc)
                expires_at = (now + timedelta(days=30)).isoformat()
                
                await db.subscriptions.update_one(
                    {"user_id": user["id"]},
                    {"$set": {
                        "plan_id": transaction["plan_id"],
                        "plan_name": plan["name"],
                        "credits": plan["credits"],
                        "credits_used": 0,
                        "expires_at": expires_at,
                        "updated_at": now.isoformat()
                    }},
                    upsert=True
                )
                
                # Reward referrer with 25 credits if applicable
                await reward_referrer(user["id"], plan["name"])
                
                return {
                    "status": "success",
                    "message": f"¡Plan {plan['name']} activado exitosamente!",
                    "plan_name": plan["name"]
                }
        
        elif transaction["type"] == "credits":
            package = CREDIT_PACKAGES.get(transaction["package_id"])
            if package:
                # Add credits to user
                await db.subscriptions.update_one(
                    {"user_id": user["id"]},
                    {"$inc": {"credits": package["credits"]}},
                    upsert=True
                )
                
                return {
                    "status": "success",
                    "message": f"¡{package['credits']} créditos añadidos!",
                    "credits_added": package["credits"]
                }
        
        return {"status": "success", "message": "Pago completado"}
    else:
        logger.error(f"PayPal execute error: {payment.error}")
        await db.payment_transactions.update_one(
            {"payment_id": payment_id},
            {"$set": {"status": "failed", "payment_status": "failed", "error": str(payment.error)}}
        )
        raise HTTPException(status_code=500, detail=f"Error al ejecutar pago: {payment.error}")

# ==================== CRYPTO/USDC PAYMENT INFO ====================

@api_router.get("/payments/crypto-info")
async def get_crypto_payment_info():
    """Get USDC wallet information for manual crypto payments"""
    if not USDC_WALLET_ADDRESS:
        raise HTTPException(status_code=500, detail="Wallet USDC no configurado")
    
    return {
        "wallet_address": USDC_WALLET_ADDRESS,
        "network": USDC_NETWORK,
        "currency": "USDC",
        "note": "Por favor incluye tu email en el memo/descripción de la transacción"
    }

# ==================== PAYMENT CONFIG ENDPOINT ====================

@api_router.get("/payments/config")
async def get_payment_config():
    """Get available payment methods configuration"""
    return {
        "stripe": {
            "enabled": bool(STRIPE_API_KEY),
            "methods": ["card", "crypto"]
        },
        "paypal": {
            "enabled": bool(PAYPAL_CLIENT_ID),
            "client_id": PAYPAL_CLIENT_ID if PAYPAL_CLIENT_ID else None
        },
        "crypto": {
            "enabled": bool(USDC_WALLET_ADDRESS),
            "wallet": USDC_WALLET_ADDRESS,
            "network": USDC_NETWORK
        }
    }

# ==================== USER PROFILE & SETTINGS ====================

@api_router.get("/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    """Get user's complete profile with subscription info"""
    subscription = await db.subscriptions.find_one({"user_id": user["id"]}, {"_id": 0})
    
    # Count referrals
    referrals_count = await db.users.count_documents({"referred_by": user["id"]})
    
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "avatar_url": user.get("avatar_url"),
        "bio": user.get("bio"),
        "referral_code": user.get("referral_code", generate_referral_code(user["id"])),
        "referrals_count": referrals_count,
        "created_at": user["created_at"],
        "subscription": subscription or {
            "plan_id": "free",
            "plan_name": "Free",
            "credits": 50,
            "credits_used": 0
        }
    }

@api_router.put("/profile")
async def update_profile(
    name: Optional[str] = None,
    bio: Optional[str] = None,
    avatar_url: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """Update user profile"""
    update_data = {}
    if name: update_data["name"] = name
    if bio is not None: update_data["bio"] = bio
    if avatar_url is not None: update_data["avatar_url"] = avatar_url
    
    if update_data:
        await db.users.update_one({"id": user["id"]}, {"$set": update_data})
    
    return {"message": "Perfil actualizado", "updated": update_data}

# ==================== CREDITS & USAGE ====================

@api_router.get("/credits")
async def get_credits(user: dict = Depends(get_current_user)):
    """Get user's current credits and remaining balance"""
    credits_info = await get_user_credits(user["id"])
    return {
        **credits_info,
        "costs": CREDIT_COSTS
    }

@api_router.get("/usage")
async def get_usage_history(user: dict = Depends(get_current_user), limit: int = 100):
    """Get user's usage history"""
    usage = await db.usage_history.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(limit)
    return {"usage": usage}

@api_router.get("/usage/stats")
async def get_usage_stats(user: dict = Depends(get_current_user)):
    """Get aggregated usage statistics"""
    pipeline = [
        {"$match": {"user_id": user["id"]}},
        {"$group": {
            "_id": "$action",
            "count": {"$sum": 1},
            "total_credits": {"$sum": "$credits_used"}
        }}
    ]
    stats = await db.usage_history.aggregate(pipeline).to_list(None)
    
    # Get this month's usage
    from datetime import timedelta
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    monthly_usage = await db.usage_history.count_documents({
        "user_id": user["id"],
        "created_at": {"$gte": month_start.isoformat()}
    })
    
    return {
        "by_action": {s["_id"]: {"count": s["count"], "credits": s["total_credits"]} for s in stats},
        "monthly_actions": monthly_usage,
        "total_actions": sum(s["count"] for s in stats),
        "total_credits_used": sum(s["total_credits"] for s in stats)
    }

# ==================== FAVORITES ====================

@api_router.get("/favorites")
async def get_favorites(user: dict = Depends(get_current_user), type: Optional[str] = None):
    """Get user's saved/favorited items"""
    query = {"user_id": user["id"]}
    if type:
        query["type"] = type
    
    favorites = await db.favorites.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"favorites": favorites}

@api_router.post("/favorites")
async def add_favorite(
    type: str,  # image, video, audio, project
    title: str,
    content_url: Optional[str] = None,
    content_data: Optional[dict] = None,
    user: dict = Depends(get_current_user)
):
    """Save an item to favorites"""
    favorite = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "type": type,
        "title": title,
        "content_url": content_url,
        "content_data": content_data or {},
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.favorites.insert_one(favorite)
    return {"message": "Guardado en favoritos", "favorite": {k: v for k, v in favorite.items() if k != "_id"}}

@api_router.delete("/favorites/{favorite_id}")
async def remove_favorite(favorite_id: str, user: dict = Depends(get_current_user)):
    """Remove item from favorites"""
    result = await db.favorites.delete_one({"id": favorite_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Favorito no encontrado")
    return {"message": "Eliminado de favoritos"}

# ==================== REFERRALS ====================

@api_router.get("/referrals")
async def get_referral_info(user: dict = Depends(get_current_user)):
    """Get user's referral information"""
    referral_code = user.get("referral_code", generate_referral_code(user["id"]))
    
    # Update user with referral code if not exists
    if not user.get("referral_code"):
        await db.users.update_one({"id": user["id"]}, {"$set": {"referral_code": referral_code}})
    
    # Get all referrals
    referrals = await db.users.find({"referred_by": user["id"]}, {"_id": 0, "id": 1, "name": 1, "created_at": 1}).to_list(100)
    
    # Get paid referrals (those who have paid for a plan)
    paid_rewards = await db.referral_rewards.find({"referrer_id": user["id"]}, {"_id": 0}).to_list(100)
    paid_referral_ids = [r["referred_user_id"] for r in paid_rewards]
    
    # Mark which referrals have paid
    for ref in referrals:
        ref["has_paid"] = ref["id"] in paid_referral_ids
    
    # Credits earned = 25 per PAID referral only
    credits_earned = len(paid_rewards) * 25
    
    return {
        "referral_code": referral_code,
        "referral_link": f"https://robotica-aitech.com/auth?ref={referral_code}",
        "referrals_count": len(referrals),
        "paid_referrals_count": len(paid_rewards),
        "credits_earned": credits_earned,
        "referrals": referrals
    }

@api_router.post("/referrals/apply")
async def apply_referral_code(code: str, user: dict = Depends(get_current_user)):
    """Apply a referral code (only works if user hasn't been referred yet)"""
    if user.get("referred_by"):
        raise HTTPException(status_code=400, detail="Ya usaste un código de referido")
    
    referrer = await db.users.find_one({"referral_code": code})
    if not referrer:
        raise HTTPException(status_code=404, detail="Código de referido inválido")
    
    if referrer["id"] == user["id"]:
        raise HTTPException(status_code=400, detail="No puedes usar tu propio código")
    
    # Update user as referred (credits will be given when they pay for a plan)
    await db.users.update_one({"id": user["id"]}, {"$set": {"referred_by": referrer["id"]}})
    
    return {"message": "¡Código aplicado! Tu referidor recibirá 25 créditos cuando actives un plan pago."}

# ==================== ADMIN ENDPOINTS ====================

ADMIN_SECRET_KEY = "robotica-admin-2024-secret"  # Change this to your own secret

@api_router.post("/admin/make-admin")
async def make_user_admin(email: str, secret_key: str):
    """Make a user admin (requires secret key)"""
    if secret_key != ADMIN_SECRET_KEY:
        raise HTTPException(status_code=403, detail="Invalid secret key")
    
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    await db.users.update_one({"email": email}, {"$set": {"is_admin": True}})
    
    # Also add to ADMIN_EMAILS list in memory
    if email not in ADMIN_EMAILS:
        ADMIN_EMAILS.append(email)
    
    return {"message": f"Usuario {email} ahora es administrador con créditos ilimitados"}

@api_router.get("/admin/check")
async def check_admin_status(user: dict = Depends(get_current_user)):
    """Check if current user is admin"""
    is_admin = user.get("is_admin", False) or user.get("email") in ADMIN_EMAILS
    return {
        "is_admin": is_admin,
        "email": user["email"],
        "plan": "Admin (Unlimited)" if is_admin else "Regular"
    }

# ==================== SUPPORT CHATBOT ====================

SUPPORT_SYSTEM_PROMPT = """You are the support assistant for Robotica-AI, an artificial intelligence platform that offers:
- AI Chat (GPT-5.2)
- Image Generation
- Video Generation (Sora 2)
- Audio Generation (Text-to-Speech)
- 3D Model Generation
- Code Creation (websites, apps, games)

PLANS:
- Free: $0/month - 35 credits
- Standard: $25/month - 200 credits  
- Premium: $200/month - 1,200 credits

EXTRA CREDITS (never expire):
- 25 credits: $5
- 50 credits: $10
- 100 credits: $20
- 500 credits: $50
- 1,000 credits: $75

COST PER ACTION:
- Chat: 1 credit
- Image: 5 credits
- Video: 50 credits
- Audio: 3 credits
- 3D: 25 credits
- Code: 2 credits

CRITICAL LANGUAGE RULE: You MUST respond in the SAME language the user writes to you. 
- If user writes in English, respond ONLY in English
- If user writes in Spanish, respond ONLY in Spanish
- If user writes in French, respond ONLY in French
- And so on for any language

Be friendly, concise and professional. If you cannot solve something, suggest contacting support@robotica-aitech.com"""

# Language-specific error messages for support chat
SUPPORT_ERROR_MESSAGES = {
    "es": "Lo siento, hubo un error. Por favor contacta a support@robotica-aitech.com",
    "en": "Sorry, there was an error. Please contact support@robotica-aitech.com",
    "fr": "Désolé, une erreur s'est produite. Veuillez contacter support@robotica-aitech.com",
    "de": "Entschuldigung, es ist ein Fehler aufgetreten. Bitte kontaktieren Sie support@robotica-aitech.com",
    "pt": "Desculpe, ocorreu um erro. Por favor, entre em contato com support@robotica-aitech.com",
    "zh": "抱歉，发生错误。请联系 support@robotica-aitech.com",
    "ja": "申し訳ありません、エラーが発生しました。support@robotica-aitech.com までご連絡ください",
    "ko": "죄송합니다. 오류가 발생했습니다. support@robotica-aitech.com으로 문의해 주세요",
    "ar": "عذراً، حدث خطأ. يرجى التواصل مع support@robotica-aitech.com",
    "hi": "क्षमा करें, एक त्रुटि हुई। कृपया support@robotica-aitech.com से संपर्क करें",
    "it": "Spiacente, si è verificato un errore. Contatta support@robotica-aitech.com",
    "ru": "Извините, произошла ошибка. Пожалуйста, свяжитесь с support@robotica-aitech.com"
}

class SupportChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    language: Optional[str] = "es"

@api_router.post("/support/chat")
async def support_chat(data: SupportChatRequest):
    """AI Support chatbot - no authentication required, multilingual"""
    try:
        session_id = data.session_id or str(uuid.uuid4())
        lang = data.language or "es"
        
        llm_chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"support-{session_id}",
            system_message=SUPPORT_SYSTEM_PROMPT
        )
        llm_chat.with_model("openai", "gpt-4o-mini")
        
        user_message = UserMessage(text=data.message)
        response = await llm_chat.send_message(user_message)
        
        return {
            "response": response,
            "session_id": session_id
        }
    except Exception as e:
        logger.error(f"Support chat error: {e}")
        error_msg = SUPPORT_ERROR_MESSAGES.get(data.language, SUPPORT_ERROR_MESSAGES["en"])
        return {
            "response": error_msg,
            "session_id": data.session_id or str(uuid.uuid4())
        }

# ==================== CONTACT FORM ====================

class ContactRequest(BaseModel):
    name: str
    email: EmailStr
    subject: str
    message: str

@api_router.post("/contact")
async def send_contact_message(data: ContactRequest):
    """Send contact form email to support"""
    try:
        # Save to database
        contact_id = str(uuid.uuid4())
        contact_doc = {
            "id": contact_id,
            "name": data.name,
            "email": data.email,
            "subject": data.subject,
            "message": data.message,
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.contact_messages.insert_one(contact_doc)
        
        # Send email if Resend is configured
        if RESEND_API_KEY:
            html_content = f"""
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #8b5cf6, #a855f7); padding: 20px; border-radius: 10px 10px 0 0;">
                    <h1 style="color: white; margin: 0;">Nuevo Mensaje de Contacto</h1>
                </div>
                <div style="background: #1e1e24; padding: 30px; border-radius: 0 0 10px 10px; color: #e5e5e5;">
                    <p><strong style="color: #a855f7;">Nombre:</strong> {data.name}</p>
                    <p><strong style="color: #a855f7;">Email:</strong> {data.email}</p>
                    <p><strong style="color: #a855f7;">Asunto:</strong> {data.subject}</p>
                    <hr style="border-color: #333;">
                    <p><strong style="color: #a855f7;">Mensaje:</strong></p>
                    <p style="background: #27272a; padding: 15px; border-radius: 8px;">{data.message}</p>
                    <hr style="border-color: #333;">
                    <p style="color: #888; font-size: 12px;">ID: {contact_id}</p>
                </div>
            </div>
            """
            
            params = {
                "from": SENDER_EMAIL,
                "to": [SUPPORT_EMAIL],
                "subject": f"[Contacto] {data.subject}",
                "html": html_content,
                "reply_to": data.email
            }
            
            try:
                await asyncio.to_thread(resend.Emails.send, params)
                await db.contact_messages.update_one({"id": contact_id}, {"$set": {"status": "sent"}})
            except Exception as email_error:
                logger.error(f"Email send error: {email_error}")
                # Still return success - message is saved in DB
        
        return {
            "success": True,
            "message": "¡Mensaje enviado! Te responderemos pronto.",
            "contact_id": contact_id
        }
        
    except Exception as e:
        logger.error(f"Contact form error: {e}")
        raise HTTPException(status_code=500, detail="Error al enviar el mensaje")

@api_router.get("/contact/messages")
async def get_contact_messages(user: dict = Depends(get_current_user)):
    """Get all contact messages (admin only)"""
    if not user.get("is_admin") and user.get("email") not in ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Solo administradores")
    
    messages = await db.contact_messages.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"messages": messages}

# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "Robotica-AI API v1.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "service": "Robotica-AI"}

# Include router and middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

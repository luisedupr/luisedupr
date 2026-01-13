from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import jwt
import bcrypt
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration
from emergentintegrations.llm.openai.video_generation import OpenAIVideoGeneration
from emergentintegrations.llm.openai import OpenAITextToSpeech
import base64
import asyncio
from fastapi.responses import StreamingResponse
import httpx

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

app = FastAPI(title="Robotica AI API")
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
    chat_id: str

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

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserCreate):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email ya registrado")
    
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_doc = {
        "id": user_id,
        "email": data.email,
        "password": hash_password(data.password),
        "name": data.name,
        "created_at": now
    }
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id)
    return TokenResponse(
        token=token,
        user=UserResponse(id=user_id, email=data.email, name=data.name, created_at=now)
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    token = create_token(user["id"])
    return TokenResponse(
        token=token,
        user=UserResponse(id=user["id"], email=user["email"], name=user["name"], created_at=user["created_at"])
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(id=user["id"], email=user["email"], name=user["name"], created_at=user["created_at"])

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
    
    # Generate AI response
    try:
        llm_chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"robotica-{chat_id}",
            system_message="""Eres Robotica AI, un asistente de inteligencia artificial avanzado. 
Eres experto en programación, desarrollo web, creación de aplicaciones y juegos.
Responde de manera útil, clara y concisa. Puedes usar markdown para formatear tus respuestas.
Cuando te pidan código, proporciona código completo y funcional."""
        )
        llm_chat.with_model("openai", "gpt-5.2")
        
        # Build context from history
        context = "\n".join([f"{'Usuario' if m['role'] == 'user' else 'Asistente'}: {m['content']}" for m in history[-10:]])
        
        user_message = UserMessage(text=f"Historial reciente:\n{context}\n\nUsuario: {data.content}")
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
            
    except Exception as e:
        logger.error(f"Video Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating video: {str(e)}")

# ==================== STREAMING CHAT ====================

@api_router.post("/chats/{chat_id}/stream")
async def stream_message(chat_id: str, data: StreamMessageRequest, user: dict = Depends(get_current_user)):
    chat = await db.chats.find_one({"id": chat_id, "user_id": user["id"]})
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    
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
                system_message="""You are Robotica AI, an advanced artificial intelligence assistant.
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
    // Clear canvas
    ctx.fillStyle = '#16213e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw snake
    ctx.fillStyle = '#22c55e';
    snake.forEach((segment, i) => {
        ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
    });
    
    // Draw food
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(food.x * gridSize, food.y * gridSize, gridSize - 2, gridSize - 2);
}

function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    
    // Wall collision
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
        resetGame();
        return;
    }
    
    // Self collision
    if (snake.some(s => s.x === head.x && s.y === head.y)) {
        resetGame();
        return;
    }
    
    snake.unshift(head);
    
    // Food collision
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreEl.textContent = score;
        food = { x: Math.floor(Math.random() * tileCount), y: Math.floor(Math.random() * tileCount) };
    } else {
        snake.pop();
    }
}

function resetGame() {
    snake = [{ x: 10, y: 10 }];
    dx = 0; dy = 0;
    score = 0;
    scoreEl.textContent = score;
}

document.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp': if (dy !== 1) { dx = 0; dy = -1; } break;
        case 'ArrowDown': if (dy !== -1) { dx = 0; dy = 1; } break;
        case 'ArrowLeft': if (dx !== 1) { dx = -1; dy = 0; } break;
        case 'ArrowRight': if (dx !== -1) { dx = 1; dy = 0; } break;
    }
});

function gameLoop() {
    moveSnake();
    drawGame();
}

setInterval(gameLoop, 100);"""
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
    btn.addEventListener('click', () => {
        alert('Card clicked!');
    });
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
        "js": """// Smooth scroll
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        document.querySelector(this.getAttribute('href')).scrollIntoView({
            behavior: 'smooth'
        });
    });
});"""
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
            
    except Exception as e:
        logger.error(f"Image Generation Error: {e}")
        raise HTTPException(status_code=500, detail=f"Error generating image: {str(e)}")

# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "Robotica AI API v1.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "service": "Robotica AI"}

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

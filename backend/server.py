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
import base64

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

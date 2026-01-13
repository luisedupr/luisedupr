"""
Robotica AI Backend API Tests
Tests for: Auth, Chat, Projects, Templates, Audio, 3D Models endpoints
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://creative-ai-hub-116.preview.emergentagent.com').rstrip('/')

# Test user credentials
TEST_EMAIL = f"test_{uuid.uuid4().hex[:8]}@robotica.test"
TEST_PASSWORD = "TestPass123!"
TEST_NAME = "Test User"


class TestHealthEndpoints:
    """Health check endpoints"""
    
    def test_root_endpoint(self):
        """Test root API endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data or "status" in data
        print(f"✓ Root endpoint working: {data}")
    
    def test_health_endpoint(self):
        """Test health check endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        # May return 200 or 404 depending on implementation
        print(f"✓ Health endpoint status: {response.status_code}")


class TestAuthEndpoints:
    """Authentication flow tests"""
    
    @pytest.fixture(scope="class")
    def registered_user(self):
        """Register a test user and return credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "name": TEST_NAME
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        assert "token" in data
        assert "user" in data
        print(f"✓ User registered: {data['user']['email']}")
        return {"token": data["token"], "user": data["user"]}
    
    def test_register_user(self, registered_user):
        """Test user registration"""
        assert registered_user["token"]
        assert registered_user["user"]["email"] == TEST_EMAIL
        assert registered_user["user"]["name"] == TEST_NAME
        print(f"✓ Registration verified for {TEST_EMAIL}")
    
    def test_login_user(self, registered_user):
        """Test user login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        print(f"✓ Login successful for {TEST_EMAIL}")
    
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "invalid@test.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✓ Invalid login correctly rejected")
    
    def test_get_current_user(self, registered_user):
        """Test get current user endpoint"""
        response = requests.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {registered_user['token']}"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == TEST_EMAIL
        print(f"✓ Current user retrieved: {data['email']}")
    
    def test_unauthorized_access(self):
        """Test unauthorized access to protected endpoint"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code in [401, 403]
        print("✓ Unauthorized access correctly rejected")


class TestChatEndpoints:
    """Chat management tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        # Try to login first
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        if response.status_code == 200:
            return response.json()["token"]
        
        # If login fails, register new user
        new_email = f"chat_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": new_email,
            "password": TEST_PASSWORD,
            "name": "Chat Test User"
        })
        assert response.status_code == 200
        return response.json()["token"]
    
    @pytest.fixture(scope="class")
    def created_chat(self, auth_token):
        """Create a chat for testing"""
        response = requests.post(f"{BASE_URL}/api/chats", 
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"title": "Test Chat"}
        )
        assert response.status_code == 200
        return response.json()
    
    def test_create_chat(self, auth_token):
        """Test chat creation"""
        response = requests.post(f"{BASE_URL}/api/chats",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"title": "New Test Chat"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["title"] == "New Test Chat"
        print(f"✓ Chat created: {data['id']}")
    
    def test_get_chats(self, auth_token):
        """Test get all chats"""
        response = requests.get(f"{BASE_URL}/api/chats",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} chats")
    
    def test_get_single_chat(self, auth_token, created_chat):
        """Test get single chat"""
        response = requests.get(f"{BASE_URL}/api/chats/{created_chat['id']}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == created_chat["id"]
        print(f"✓ Retrieved chat: {data['id']}")
    
    def test_update_chat(self, auth_token, created_chat):
        """Test update chat title"""
        response = requests.put(f"{BASE_URL}/api/chats/{created_chat['id']}",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"title": "Updated Chat Title"}
        )
        assert response.status_code == 200
        print(f"✓ Chat updated: {created_chat['id']}")
    
    def test_delete_chat(self, auth_token):
        """Test delete chat"""
        # Create a chat to delete
        create_response = requests.post(f"{BASE_URL}/api/chats",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={"title": "Chat to Delete"}
        )
        chat_id = create_response.json()["id"]
        
        # Delete it
        response = requests.delete(f"{BASE_URL}/api/chats/{chat_id}",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        print(f"✓ Chat deleted: {chat_id}")


class TestMessageEndpoints:
    """Message/AI Chat tests - Note: AI response may take time"""
    
    @pytest.fixture(scope="class")
    def auth_and_chat(self):
        """Get auth token and create chat"""
        email = f"msg_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": TEST_PASSWORD,
            "name": "Message Test User"
        })
        token = response.json()["token"]
        
        chat_response = requests.post(f"{BASE_URL}/api/chats",
            headers={"Authorization": f"Bearer {token}"},
            json={"title": "Message Test Chat"}
        )
        chat = chat_response.json()
        return {"token": token, "chat_id": chat["id"]}
    
    def test_get_messages_empty(self, auth_and_chat):
        """Test get messages from empty chat"""
        response = requests.get(
            f"{BASE_URL}/api/chats/{auth_and_chat['chat_id']}/messages",
            headers={"Authorization": f"Bearer {auth_and_chat['token']}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved messages (empty chat): {len(data)}")


class TestTemplatesEndpoints:
    """Templates API tests"""
    
    def test_get_all_templates(self):
        """Test get all templates - public endpoint"""
        response = requests.get(f"{BASE_URL}/api/templates")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        print(f"✓ Retrieved {len(data)} templates")
        
        # Verify template structure
        template = data[0]
        assert "id" in template
        assert "name" in template
        assert "category" in template
        print(f"✓ Template structure verified: {template['name']}")
    
    def test_get_specific_template(self):
        """Test get specific template by ID"""
        # First get all templates
        all_response = requests.get(f"{BASE_URL}/api/templates")
        templates = all_response.json()
        
        if templates:
            template_id = templates[0]["id"]
            response = requests.get(f"{BASE_URL}/api/templates/{template_id}")
            assert response.status_code == 200
            data = response.json()
            assert data["id"] == template_id
            assert "html" in data
            assert "css" in data
            assert "js" in data
            print(f"✓ Retrieved template: {data['name']}")
    
    def test_get_nonexistent_template(self):
        """Test 404 for nonexistent template"""
        response = requests.get(f"{BASE_URL}/api/templates/nonexistent-id")
        assert response.status_code == 404
        print("✓ Nonexistent template returns 404")


class TestProjectEndpoints:
    """Project management tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        email = f"proj_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": TEST_PASSWORD,
            "name": "Project Test User"
        })
        return response.json()["token"]
    
    def test_create_project(self, auth_token):
        """Test project creation"""
        response = requests.post(f"{BASE_URL}/api/projects",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "name": "Test Website Project",
                "type": "website",
                "description": "A test project"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["name"] == "Test Website Project"
        assert data["type"] == "website"
        assert "html_code" in data
        assert "css_code" in data
        assert "js_code" in data
        print(f"✓ Project created: {data['id']}")
    
    def test_get_projects(self, auth_token):
        """Test get all projects"""
        response = requests.get(f"{BASE_URL}/api/projects",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} projects")
    
    def test_create_game_project(self, auth_token):
        """Test game project creation with correct template"""
        response = requests.post(f"{BASE_URL}/api/projects",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "name": "Test Game Project",
                "type": "game",
                "description": "A test game"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["type"] == "game"
        assert "canvas" in data["html_code"].lower()
        print(f"✓ Game project created with canvas template")
    
    def test_create_app_project(self, auth_token):
        """Test app project creation"""
        response = requests.post(f"{BASE_URL}/api/projects",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "name": "Test App Project",
                "type": "app",
                "description": "A test app"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["type"] == "app"
        print(f"✓ App project created: {data['id']}")


class TestAudioEndpoints:
    """Audio/TTS API tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        email = f"audio_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": TEST_PASSWORD,
            "name": "Audio Test User"
        })
        return response.json()["token"]
    
    def test_get_available_voices(self):
        """Test get available voices endpoint"""
        response = requests.get(f"{BASE_URL}/api/audio/voices")
        assert response.status_code == 200
        data = response.json()
        assert "voices" in data
        assert "models" in data
        assert len(data["voices"]) > 0
        print(f"✓ Retrieved {len(data['voices'])} voices")
        
        # Verify voice structure
        voice = data["voices"][0]
        assert "id" in voice
        assert "name" in voice
        print(f"✓ Voice structure verified: {voice['name']}")
    
    def test_audio_endpoint_exists(self, auth_token):
        """Test audio generate endpoint exists (without actually generating)"""
        # Just verify the endpoint exists and requires auth
        response = requests.post(f"{BASE_URL}/api/audio/generate",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "text": "",  # Empty text should fail validation
                "voice": "alloy"
            }
        )
        # Should return 400 for empty text or 422 for validation error, not 404
        assert response.status_code in [400, 422, 500]
        print(f"✓ Audio endpoint exists (status: {response.status_code})")


class TestModel3DEndpoints:
    """3D Model generation tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        email = f"3d_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": TEST_PASSWORD,
            "name": "3D Test User"
        })
        return response.json()["token"]
    
    def test_3d_generate_placeholder(self, auth_token):
        """Test 3D generation returns placeholder without FAL_API_KEY"""
        response = requests.post(f"{BASE_URL}/api/models3d/generate",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "prompt": "A simple cube",
                "format": "glb"
            }
        )
        assert response.status_code == 200
        data = response.json()
        # Should return placeholder status since FAL_API_KEY is not set
        assert data.get("status") == "placeholder" or "model_url" in data
        print(f"✓ 3D endpoint working (placeholder mode): {data.get('status', 'generated')}")


class TestVideoEndpoints:
    """Video generation tests - Note: These are slow operations"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        email = f"video_test_{uuid.uuid4().hex[:8]}@robotica.test"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": TEST_PASSWORD,
            "name": "Video Test User"
        })
        return response.json()["token"]
    
    def test_video_endpoint_exists(self, auth_token):
        """Test video generate endpoint exists"""
        # Just verify the endpoint exists - don't actually generate (takes too long)
        response = requests.post(f"{BASE_URL}/api/videos/generate",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "prompt": "",  # Empty prompt
                "duration": 4
            },
            timeout=5  # Short timeout - we just want to verify endpoint exists
        )
        # Should not return 404
        assert response.status_code != 404
        print(f"✓ Video endpoint exists (status: {response.status_code})")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])

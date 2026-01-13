import requests
import sys
import json
import time
from datetime import datetime

class RoboticaAPITester:
    def __init__(self, base_url="https://creative-ai-hub-116.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test data storage
        self.test_user_email = f"test_user_{int(time.time())}@robotica.ai"
        self.test_user_password = "TestPass123!"
        self.test_user_name = "Test User"
        self.created_chat_id = None
        self.created_project_id = None

    def log_test(self, name, success, details="", error=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {error}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "error": error
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            
            if success:
                self.log_test(name, True, f"Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_detail = response.json()
                    error_msg += f" - {error_detail}"
                except:
                    error_msg += f" - {response.text[:200]}"
                
                self.log_test(name, False, error=error_msg)
                return False, {}

        except requests.exceptions.Timeout:
            self.log_test(name, False, error="Request timeout (30s)")
            return False, {}
        except Exception as e:
            self.log_test(name, False, error=f"Request error: {str(e)}")
            return False, {}

    def test_health_endpoints(self):
        """Test basic health endpoints"""
        print("\n" + "="*50)
        print("TESTING HEALTH ENDPOINTS")
        print("="*50)
        
        # Test root endpoint
        self.run_test("Root Endpoint", "GET", "", 200)
        
        # Test health endpoint
        self.run_test("Health Check", "GET", "health", 200)

    def test_auth_flow(self):
        """Test complete authentication flow"""
        print("\n" + "="*50)
        print("TESTING AUTHENTICATION FLOW")
        print("="*50)
        
        # Test user registration
        register_data = {
            "email": self.test_user_email,
            "password": self.test_user_password,
            "name": self.test_user_name
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=register_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   ✓ Token received: {self.token[:20]}...")
            print(f"   ✓ User ID: {self.user_id}")
        
        # Test user login
        login_data = {
            "email": self.test_user_email,
            "password": self.test_user_password
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            print(f"   ✓ Login token: {self.token[:20]}...")
        
        # Test get current user
        if self.token:
            self.run_test("Get Current User", "GET", "auth/me", 200)

    def test_chat_functionality(self):
        """Test chat creation and management"""
        print("\n" + "="*50)
        print("TESTING CHAT FUNCTIONALITY")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping chat tests - no auth token")
            return
        
        # Test create chat
        chat_data = {"title": "Test Chat"}
        success, response = self.run_test(
            "Create Chat",
            "POST",
            "chats",
            200,
            data=chat_data
        )
        
        if success and 'id' in response:
            self.created_chat_id = response['id']
            print(f"   ✓ Chat created with ID: {self.created_chat_id}")
        
        # Test get chats
        self.run_test("Get User Chats", "GET", "chats", 200)
        
        # Test get specific chat
        if self.created_chat_id:
            self.run_test(
                "Get Specific Chat",
                "GET",
                f"chats/{self.created_chat_id}",
                200
            )
            
            # Test update chat
            update_data = {"title": "Updated Test Chat"}
            self.run_test(
                "Update Chat",
                "PUT",
                f"chats/{self.created_chat_id}",
                200,
                data=update_data
            )

    def test_message_functionality(self):
        """Test message sending and AI integration"""
        print("\n" + "="*50)
        print("TESTING MESSAGE & AI INTEGRATION")
        print("="*50)
        
        if not self.token or not self.created_chat_id:
            print("❌ Skipping message tests - no auth token or chat ID")
            return
        
        # Test get messages (should be empty initially)
        self.run_test(
            "Get Chat Messages",
            "GET",
            f"chats/{self.created_chat_id}/messages",
            200
        )
        
        # Test send message (this will test AI integration)
        message_data = {
            "content": "Hola, ¿puedes ayudarme con un simple ejemplo de HTML?",
            "chat_id": self.created_chat_id
        }
        
        print("   🤖 Testing AI integration (this may take 10-15 seconds)...")
        success, response = self.run_test(
            "Send Message & AI Response",
            "POST",
            f"chats/{self.created_chat_id}/messages",
            200,
            data=message_data
        )
        
        if success:
            print(f"   ✓ AI Response received: {response.get('content', '')[:100]}...")
        
        # Test get messages again (should have user message + AI response)
        self.run_test(
            "Get Messages After AI Response",
            "GET",
            f"chats/{self.created_chat_id}/messages",
            200
        )

    def test_project_functionality(self):
        """Test project creation and management"""
        print("\n" + "="*50)
        print("TESTING PROJECT FUNCTIONALITY")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping project tests - no auth token")
            return
        
        # Test create project
        project_data = {
            "name": "Test Website Project",
            "type": "website",
            "description": "A test website project"
        }
        
        success, response = self.run_test(
            "Create Project",
            "POST",
            "projects",
            200,
            data=project_data
        )
        
        if success and 'id' in response:
            self.created_project_id = response['id']
            print(f"   ✓ Project created with ID: {self.created_project_id}")
        
        # Test get projects
        self.run_test("Get User Projects", "GET", "projects", 200)
        
        # Test get specific project
        if self.created_project_id:
            self.run_test(
                "Get Specific Project",
                "GET",
                f"projects/{self.created_project_id}",
                200
            )
            
            # Test update project code
            code_update = {
                "html_code": "<h1>Updated HTML</h1>",
                "css_code": "h1 { color: blue; }",
                "js_code": "console.log('Updated JS');"
            }
            
            self.run_test(
                "Update Project Code",
                "PUT",
                f"projects/{self.created_project_id}/code",
                200,
                data=code_update
            )

    def test_ai_code_generation(self):
        """Test AI code generation functionality"""
        print("\n" + "="*50)
        print("TESTING AI CODE GENERATION")
        print("="*50)
        
        if not self.token or not self.created_project_id:
            print("❌ Skipping AI code generation tests - no auth token or project ID")
            return
        
        # Test AI code generation
        generation_data = {
            "project_id": self.created_project_id,
            "prompt": "Crea una página web simple con un botón que cambie el color de fondo cuando se haga clic"
        }
        
        print("   🤖 Testing AI code generation (this may take 15-20 seconds)...")
        success, response = self.run_test(
            "AI Code Generation",
            "POST",
            f"projects/{self.created_project_id}/generate",
            200,
            data=generation_data
        )
        
        if success:
            print(f"   ✓ Generated HTML: {response.get('html_code', '')[:100]}...")
            print(f"   ✓ Generated CSS: {response.get('css_code', '')[:100]}...")
            print(f"   ✓ Generated JS: {response.get('js_code', '')[:100]}...")

    def test_image_generation(self):
        """Test AI image generation functionality"""
        print("\n" + "="*50)
        print("TESTING AI IMAGE GENERATION")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping image generation tests - no auth token")
            return
        
        # Test AI image generation
        image_data = {
            "prompt": "A beautiful sunset over mountains with vibrant colors",
            "style": "natural"
        }
        
        print("   🎨 Testing AI image generation (this may take 30-60 seconds)...")
        success, response = self.run_test(
            "AI Image Generation",
            "POST",
            "images/generate",
            200,
            data=image_data
        )
        
        if success:
            if 'image_base64' in response:
                image_size = len(response['image_base64'])
                print(f"   ✓ Image generated successfully (base64 size: {image_size} chars)")
                print(f"   ✓ Prompt used: {response.get('prompt', 'N/A')}")
            else:
                print("   ⚠️ Response received but no image_base64 field found")
        
        # Test image generation with different style
        image_data_artistic = {
            "prompt": "A robot working on a computer, digital art style",
            "style": "artistic"
        }
        
        print("   🎨 Testing AI image generation with artistic style...")
        success, response = self.run_test(
            "AI Image Generation (Artistic Style)",
            "POST",
            "images/generate",
            200,
            data=image_data_artistic
        )

    def test_video_generation(self):
        """Test AI video generation functionality (Sora 2)"""
        print("\n" + "="*50)
        print("TESTING AI VIDEO GENERATION (SORA 2)")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping video generation tests - no auth token")
            return
        
        # Test AI video generation
        video_data = {
            "prompt": "A cat playing piano in a cozy jazz club",
            "duration": 4,
            "size": "1280x720"
        }
        
        print("   🎬 Testing AI video generation (this may take 2-5 minutes)...")
        success, response = self.run_test(
            "AI Video Generation (Sora 2)",
            "POST",
            "videos/generate",
            200,
            data=video_data
        )
        
        if success:
            if 'video_base64' in response:
                video_size = len(response['video_base64'])
                print(f"   ✓ Video generated successfully (base64 size: {video_size} chars)")
                print(f"   ✓ Prompt used: {response.get('prompt', 'N/A')}")
                print(f"   ✓ Duration: {response.get('duration', 'N/A')} seconds")
            else:
                print("   ⚠️ Response received but no video_base64 field found")

    def test_streaming_chat(self):
        """Test streaming chat functionality"""
        print("\n" + "="*50)
        print("TESTING STREAMING CHAT")
        print("="*50)
        
        if not self.token or not self.created_chat_id:
            print("❌ Skipping streaming chat tests - no auth token or chat ID")
            return
        
        # Test streaming chat endpoint
        stream_data = {
            "content": "Tell me a short joke about robots",
            "chat_id": self.created_chat_id
        }
        
        print("   🔄 Testing streaming chat endpoint...")
        
        # Note: For testing purposes, we'll just check if the endpoint responds
        # Full streaming testing would require more complex handling
        try:
            url = f"{self.base_url}/chats/{self.created_chat_id}/stream"
            headers = {
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {self.token}'
            }
            
            response = requests.post(url, json=stream_data, headers=headers, timeout=30, stream=True)
            
            if response.status_code == 200:
                # Read first few chunks to verify streaming works
                chunks_received = 0
                for chunk in response.iter_content(chunk_size=1024):
                    if chunk:
                        chunks_received += 1
                        if chunks_received >= 3:  # Just test first few chunks
                            break
                
                self.log_test("Streaming Chat Endpoint", True, f"Received {chunks_received} chunks")
                print(f"   ✓ Streaming response received ({chunks_received} chunks)")
            else:
                self.log_test("Streaming Chat Endpoint", False, error=f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_test("Streaming Chat Endpoint", False, error=str(e))

    def test_templates_api(self):
        """Test code templates API"""
        print("\n" + "="*50)
        print("TESTING TEMPLATES API")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping templates tests - no auth token")
            return
        
        # Test get all templates
        success, response = self.run_test(
            "Get All Templates",
            "GET",
            "templates",
            200
        )
        
        template_id = None
        if success and isinstance(response, list) and len(response) > 0:
            template_count = len(response)
            print(f"   ✓ Retrieved {template_count} templates")
            
            # Check template structure
            first_template = response[0]
            required_fields = ['id', 'name', 'category', 'description', 'html', 'css', 'js']
            missing_fields = [field for field in required_fields if field not in first_template]
            
            if not missing_fields:
                print(f"   ✓ Template structure valid")
                template_id = first_template['id']
            else:
                print(f"   ⚠️ Template missing fields: {missing_fields}")
        
        # Test get specific template
        if template_id:
            success, response = self.run_test(
                "Get Specific Template",
                "GET",
                f"templates/{template_id}",
                200
            )
            
            if success:
                print(f"   ✓ Retrieved template: {response.get('name', 'Unknown')}")
                print(f"   ✓ Category: {response.get('category', 'Unknown')}")
        
        # Test non-existent template
        self.run_test(
            "Get Non-existent Template",
            "GET",
            "templates/non-existent-id",
            404
        )

    def test_cleanup(self):
        """Clean up test data"""
        print("\n" + "="*50)
        print("CLEANING UP TEST DATA")
        print("="*50)
        
        if not self.token:
            print("❌ Skipping cleanup - no auth token")
            return
        
        # Delete test project
        if self.created_project_id:
            self.run_test(
                "Delete Test Project",
                "DELETE",
                f"projects/{self.created_project_id}",
                200
            )
        
        # Delete test chat
        if self.created_chat_id:
            self.run_test(
                "Delete Test Chat",
                "DELETE",
                f"chats/{self.created_chat_id}",
                200
            )

    def print_summary(self):
        """Print test summary"""
        print("\n" + "="*60)
        print("TEST SUMMARY")
        print("="*60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        # Print failed tests
        failed_tests = [t for t in self.test_results if not t['success']]
        if failed_tests:
            print(f"\n❌ FAILED TESTS ({len(failed_tests)}):")
            for test in failed_tests:
                print(f"   • {test['test']}: {test['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    print("🤖 Starting Robotica AI Backend API Tests")
    print("="*60)
    
    tester = RoboticaAPITester()
    
    try:
        # Run all test suites
        tester.test_health_endpoints()
        tester.test_auth_flow()
        tester.test_chat_functionality()
        tester.test_message_functionality()
        tester.test_project_functionality()
        tester.test_ai_code_generation()
        tester.test_image_generation()
        tester.test_video_generation()  # New video generation tests
        tester.test_streaming_chat()    # New streaming chat tests
        tester.test_templates_api()     # New templates API tests
        tester.test_cleanup()
        
        # Print summary
        all_passed = tester.print_summary()
        
        return 0 if all_passed else 1
        
    except KeyboardInterrupt:
        print("\n\n⚠️ Tests interrupted by user")
        return 1
    except Exception as e:
        print(f"\n\n💥 Unexpected error: {str(e)}")
        return 1

if __name__ == "__main__":
    sys.exit(main())
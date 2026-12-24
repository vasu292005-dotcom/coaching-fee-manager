import os

# Guarantee all automated unit tests run isolated from live external credentials or databases
os.environ["APP_ENV"] = "test"
os.environ["USE_MOCK_DATA"] = "true"
os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"
os.environ["GEMINI_API_KEY"] = ""

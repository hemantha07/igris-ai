"""
WSGI entry point for PythonAnywhere deployment.
PythonAnywhere uses this file to serve the Flask app.
"""

import sys
import os

# Add the project directory to the Python path
project_home = os.path.dirname(os.path.abspath(__file__))
if project_home not in sys.path:
    sys.path.insert(0, project_home)

# Set working directory so relative paths (like conversation_history.json) work
os.chdir(project_home)

# Load environment variables from .env file
from dotenv import load_dotenv
load_dotenv(os.path.join(project_home, '.env'), override=True)

# Import the Flask app
from app import app as application

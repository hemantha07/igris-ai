"""
IGRIS AI Assistant - Setup Script
Run this script first to set up the project.
"""

import os
import shutil
import subprocess
import sys


def main():
    print("\n⚔️  IGRIS AI Assistant — Setup")
    print("=" * 40)

    # Create directories
    os.makedirs("static/images", exist_ok=True)
    os.makedirs("templates", exist_ok=True)
    print("✅ Directories created")

    # Install dependencies
    print("\n📦 Installing dependencies...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
    print("✅ Dependencies installed")

    # Check for avatar image
    avatar_path = os.path.join("static", "images", "igris_avatar.png")
    if not os.path.exists(avatar_path):
        print(f"\n⚠️  Avatar image not found at: {avatar_path}")
        print("   Please place your IGRIS avatar image at that location.")
        print("   The app will still work with a fallback icon.")
    else:
        print("✅ Avatar image found")

    # Check for .env file
    if not os.path.exists(".env"):
        print("\n⚠️  .env file not found!")
        print("   Creating template .env file...")
        with open(".env", "w") as f:
            f.write("GROQ_API_KEY=your_groq_api_key_here\n")
            f.write("USER_NAME=Hemanth (KING)\n")
            f.write("ASSISTANT_NAME=IGRIS\n")
            f.write("SECRET_KEY=igris-shadow-knight-secret-2026\n")
        print("   ✅ .env template created — add your Groq API key!")
    else:
        print("✅ .env file found")

    print("\n" + "=" * 40)
    print("🎉 Setup complete!")
    print("\nTo run IGRIS:")
    print(f"  {sys.executable} app.py")
    print("\nThen open: http://localhost:5000")
    print("=" * 40 + "\n")


if __name__ == "__main__":
    main()

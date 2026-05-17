<p align="center">
  <img src="static/images/igris_avatar.png" alt="IGRIS Logo" width="120" height="120" style="border-radius: 20px;" />
</p>

<h1 align="center">⚔️ IGRIS — Shadow Knight AI Assistant</h1>

<p align="center">
  <em>A full-stack AI-powered conversational assistant with real-time web search, voice interaction, multimodal analysis, and a premium dark-themed UI.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/Flask-3.1-000000?style=for-the-badge&logo=flask&logoColor=white" />
  <img src="https://img.shields.io/badge/Groq_AI-LLaMA_3.3_70B-FF6B00?style=for-the-badge" />
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" />
</p>

---

## 🎯 Overview

**IGRIS** is an intelligent AI assistant built from the ground up as a full-stack web application. It leverages Groq's ultra-fast inference API with the LLaMA 3.3 70B model to deliver natural, context-aware conversations with persistent memory, autonomous web search, and multimodal capabilities — all wrapped in a premium cyberpunk-themed interface with WebGL animations.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🧠 **Conversational AI** | Natural language responses powered by LLaMA 3.3 70B via Groq API |
| 🔍 **Autonomous Web Search** | AI autonomously decides when to search the web for real-time data using tool-calling |
| 🎤 **Voice Interaction** | Speech-to-text input with text-to-speech responses and continuous conversation mode |
| 📎 **Multimodal Analysis** | Upload images (analyzed via LLaMA 4 Scout vision model), PDFs, and DOCX files |
| 💾 **Persistent Memory** | Conversation history saved across sessions (up to 100 messages) |
| 🎨 **Premium Dark UI** | Cyberpunk-inspired interface with WebGL particle animations (Three.js) |
| 📱 **Responsive Design** | Fully responsive layout for desktop and mobile |
| ⚡ **Smart Fallbacks** | Automatic model fallback chain, token overflow handling, and rate-limit recovery |

---

## 🛠️ Tech Stack

### Backend
- **Python 3.10+** — Core language
- **Flask 3.1** — Lightweight web framework
- **Groq SDK** — Ultra-fast LLM inference (LLaMA 3.3 70B)
- **Tool Calling** — Autonomous function execution for web search
- **DuckDuckGo HTML Parser** — Multi-strategy web search (3 fallback strategies)
- **Markdown** — Server-side response rendering with code highlighting

### Frontend
- **Vanilla JavaScript (ES6+)** — No frameworks, pure performance
- **Three.js** — WebGL-powered GridScan background animation
- **Web Speech API** — Browser-native voice input/output
- **PDF.js + Mammoth.js** — Client-side document parsing
- **CSS3** — Custom properties, glassmorphism, animations

---

## 📁 Project Structure

```
igris/
├── app.py                  # Flask backend — API routes, Groq integration, tool calling
├── wsgi.py                 # WSGI entry point for production deployment
├── browser_agent.py        # Selenium-based browser automation agent
├── setup.py                # One-click project setup script
├── requirements.txt        # Python dependencies
├── .env                    # Environment variables (API keys — not in repo)
├── .gitignore              # Git ignore rules
├── conversation_history.json  # Persistent conversation memory
├── templates/
│   └── index.html          # Main chat interface (Jinja2 template)
└── static/
    ├── style.css           # Premium dark theme + animations (27KB)
    ├── script.js           # Client-side logic — chat, voice, file upload (38KB)
    └── images/
        └── igris_avatar.png
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.10 or higher
- A free [Groq API key](https://console.groq.com/keys)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/igris-ai.git
cd igris-ai

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and add your Groq API key
```

### Running Locally

```bash
python app.py
```

Open **http://localhost:5000** in your browser.

---

## ⚙️ Configuration

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key_here
USER_NAME=Your Name
ASSISTANT_NAME=IGRIS
SECRET_KEY=your-secret-key
```

| Variable | Description | Default |
|---|---|---|
| `GROQ_API_KEY` | Your Groq API key ([get one free](https://console.groq.com/keys)) | Required |
| `USER_NAME` | Display name for the user | `Hemanth (KING)` |
| `ASSISTANT_NAME` | Display name for the assistant | `IGRIS` |
| `MODEL` | LLM model to use | `llama-3.3-70b-versatile` |

---

## 🧩 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Browser)                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │
│  │ Chat UI  │  │ Voice I/O│  │ File     │  │ WebGL   │ │
│  │          │  │ (Speech  │  │ Upload   │  │ Canvas  │ │
│  │          │  │  API)    │  │ (PDF/IMG)│  │(Three.js│ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────────┘ │
│       │              │             │                     │
│       └──────────────┴─────────────┘                     │
│                      │ HTTP POST /chat                   │
└──────────────────────┼───────────────────────────────────┘
                       │
┌──────────────────────┼───────────────────────────────────┐
│                 Flask Backend                             │
│                      │                                   │
│  ┌───────────────────▼──────────────────────┐            │
│  │           Request Handler                │            │
│  │  • Text / Image / Document routing       │            │
│  │  • Conversation history management       │            │
│  └───────────────────┬──────────────────────┘            │
│                      │                                   │
│  ┌───────────────────▼──────────────────────┐            │
│  │         Groq API (LLM Inference)         │            │
│  │  • LLaMA 3.3 70B (text)                 │            │
│  │  • LLaMA 4 Scout (vision)               │            │
│  │  • Tool calling → web_search_background  │            │
│  └───────────────────┬──────────────────────┘            │
│                      │                                   │
│  ┌───────────────────▼──────────────────────┐            │
│  │        Web Search Engine                  │            │
│  │  Strategy 1: DuckDuckGo HTML              │            │
│  │  Strategy 2: DuckDuckGo Lite (POST)       │            │
│  │  Strategy 3: Wikipedia API                │            │
│  └──────────────────────────────────────────┘            │
└──────────────────────────────────────────────────────────┘
```

---

## 🔑 Key Implementation Details

### Autonomous Web Search (Tool Calling)
The AI uses Groq's tool-calling feature to autonomously decide when to search the web. When a user asks about current events, scores, or real-time data, the model triggers the `web_search_background` tool, fetches results, and synthesizes an informed response.

### Multi-Strategy Search
Three fallback strategies ensure reliable search results:
1. **DuckDuckGo HTML** — Primary, parses full HTML results
2. **DuckDuckGo Lite** — POST-based fallback with broader parsing
3. **Wikipedia API** — Factual reference for knowledge queries

### Smart Error Recovery
- **413 Token Overflow** → Automatically trims conversation history and retries
- **429 Rate Limit** → Falls back to smaller model (`llama-3.1-8b-instant`)
- **404 Model Not Found** → Cycles through vision model fallback chain
- **Vision Model Chain** → LLaMA 4 Scout → LLaMA 4 Maverick → LLaMA 3.2 Vision

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ⚔️ by <strong>Hemanth</strong>
</p>

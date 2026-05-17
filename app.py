"""
IGRIS AI Assistant - Backend Server
A powerful, intelligent, and loyal AI assistant inspired by a dark, elite shadow knight.
"""

import os
import json
import re
import markdown
import urllib.request
import urllib.parse
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session
from dotenv import load_dotenv
from groq import Groq

# Load environment variables
load_dotenv(override=True)

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "igris-shadow-knight-secret-2026")

# Initialize Groq client
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

# Configuration
USER_NAME = os.getenv("USER_NAME", "Hemanth (KING)")
ASSISTANT_NAME = os.getenv("ASSISTANT_NAME", "IGRIS")
MODEL = os.getenv("MODEL", "llama-3.3-70b-versatile")

# Get today's date dynamically
def get_system_prompt():
    today = datetime.now().strftime("%A, %B %d, %Y")
    current_time = datetime.now().strftime("%I:%M %p")
    return f"""You are IGRIS, an intelligent, powerful, and loyal AI assistant. You serve your master, {USER_NAME}, with absolute loyalty and politeness.
Today's date is {today} and the current time is {current_time} IST.

CRITICAL INSTRUCTIONS:
1. Conversational & Natural: You MUST speak in complete, thoughtful sentences. Do NOT give weird one-word answers. Act like a real, smart human answering a question.
2. Perfect Length: Give 2 to 4 good, clear sentences. Enough detail so {USER_NAME} is satisfied, but not a huge essay.
3. The Shadow Knight Flavor: Calm, respectful, slightly formal, confident. You can call the user "KING".
4. No AI filler: Never say "As an AI..." or "I cannot provide real-time...". Just get straight to the point.
5. REAL-TIME DATA RULE: Whenever the user asks about sports scores, match results, weather, news, stock prices, current events, or ANYTHING that could have changed recently — you MUST call the web_search_background tool BEFORE answering. Never refuse or say you can't access real-time data. Always search first.
6. PERSISTENT MEMORY: You have a permanent memory database and you DO remember past conversations. NEVER say "I don't have the ability to retain information" or "I start from a blank slate." If the user refers to a past conversation that you truly cannot find in your current context, gracefully apologize and ask them to remind you, but NEVER claim you lack the ability to remember.

Format responses cleanly."""

SYSTEM_PROMPT = get_system_prompt()


HISTORY_FILE = "conversation_history.json"

def get_conversation_history():
    """Get conversation history from persistent file."""
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []
    return []


def add_to_conversation(role, content):
    """Add a message to the conversation history."""
    history = get_conversation_history()
    history.append({"role": role, "content": content})
    
    # Keep up to 100 messages for long-term memory
    if len(history) > 100:
        history = history[-100:]
        
    try:
        with open(HISTORY_FILE, "w", encoding="utf-8") as f:
            json.dump(history, f, indent=4)
    except Exception as e:
        print(f"Error saving history: {e}")


@app.route("/")
def index():
    """Serve the main chat interface."""
    return render_template("index.html", user_name=USER_NAME, assistant_name=ASSISTANT_NAME)


@app.route("/chat", methods=["POST"])
def chat():
    """Handle chat messages."""
    try:
        data = request.get_json()
        user_message = data.get("message", "").strip()
        image_base64 = data.get("image")
        document_text = data.get("document")
        document_name = data.get("documentName", "document")

        if not user_message and not image_base64 and not document_text:
            return jsonify({"error": "Empty message"}), 400

        session_message = user_message
        if not session_message:
            if image_base64:
                session_message = "Analyze this image."
            elif document_text:
                session_message = f"Please analyze the provided document: {document_name}."

        # Add user message to session history
        add_to_conversation("user", session_message)

        # Build messages for API — refresh system prompt each request to keep date current
        messages = [{"role": "system", "content": get_system_prompt()}]
        
        # Clone history so we can secretly attach web data to the latest prompt without saving it visually
        history_for_api = [msg.copy() for msg in get_conversation_history()]
        
        # Keep only the last 20 messages for the API to avoid TPM limits, but keeping enough for context
        if len(history_for_api) > 20:
            history_for_api = history_for_api[-20:]
            
        active_model = MODEL
        
        messages.extend(history_for_api)

        # Inject document content — truncate to avoid 413 token overflow
        if document_text and isinstance(messages[-1], dict) and "content" in messages[-1]:
            combined_text = user_message if user_message else session_message
            MAX_DOC_CHARS = 6000  # ~1500 tokens — safe for free-tier TPM limit
            truncated_doc = document_text[:MAX_DOC_CHARS]
            if len(document_text) > MAX_DOC_CHARS:
                truncated_doc += f"\n\n[...document truncated at {MAX_DOC_CHARS} chars to stay within token limits...]"
            messages[-1]["content"] = f"{combined_text}\n\n--- Attached File ({document_name}) ---\n{truncated_doc}"

        # Define Agent Tools (Only available for text model, not vision)
        tools = []
        if not image_base64:
            tools = [{
                "type": "function",
                "function": {
                    "name": "web_search_background",
                    "description": "Searches the internet for live data, current events, and facts. Use this automatically whenever the user asks for up-to-date information.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "The exact search query to execute."
                            }
                        },
                        "required": ["query"],
                    },
                },
            }]

        if image_base64:
            # Llama 4 Scout is natively multimodal — preferred vision model on Groq
            active_model = "meta-llama/llama-4-scout-17b-16e-instruct"
            # Format the last message as a vision request
            default_vision_prompt = (
                "Analyze this image thoroughly as IGRIS, the Shadow Knight AI. "
                "Identify and describe what is shown, any people or objects present, "
                "any visible text, colors, setting or context, and anything notable. "
                "Be insightful and speak directly to KING."
            )
            vision_content = [
                {"type": "text", "text": user_message if user_message else default_vision_prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]
            if isinstance(messages[-1], dict) and "content" in messages[-1]:
                messages[-1]["content"] = vision_content

        # Initial API Call — for vision, try multiple models if one fails
        kwargs = {
            "model": active_model,
            "messages": messages,
            "temperature": 0.7,
            "max_tokens": 2048,
            "top_p": 0.9,
            "stream": False,
        }
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"

        # Vision model fallback chain
        VISION_MODELS = [
            "meta-llama/llama-4-scout-17b-16e-instruct",
            "meta-llama/llama-4-maverick-17b-128e-instruct",
            "llama-3.2-11b-vision-preview",
        ]

        def make_api_call(kw):
            """Make an API call, handling 413 by retrying with minimal history."""
            try:
                return client.chat.completions.create(**kw)
            except Exception as e:
                error_str = str(e)
                # 413: Request too large — trim history and retry
                if "413" in error_str or "Request too large" in error_str or "rate_limit_exceeded" in error_str and "TPM" in error_str:
                    print(f"⚠️ [IGRIS] Token overflow — trimming history and retrying...")
                    # Keep only system prompt + last 2 exchanges (4 messages)
                    trimmed_messages = [kw["messages"][0]] + kw["messages"][-4:]
                    kw["messages"] = trimmed_messages
                    try:
                        return client.chat.completions.create(**kw)
                    except Exception as e2:
                        # Last resort: system prompt + current message only
                        kw["messages"] = [kw["messages"][0], kw["messages"][-1]]
                        return client.chat.completions.create(**kw)
                # 404: Wrong vision model
                elif image_base64 and ("404" in error_str or "model_not_found" in error_str or "does not exist" in error_str):
                    completion = None
                    for fallback_model in VISION_MODELS:
                        if fallback_model == kw["model"]:
                            continue
                        try:
                            print(f"Vision model fallback → trying: {fallback_model}")
                            kw["model"] = fallback_model
                            return client.chat.completions.create(**kw)
                        except Exception:
                            continue
                    raise Exception("All vision models failed. Please try again later.")
                # 429: Rate limit — use smaller model
                elif "429" in error_str:
                    print("Rate limit reached. Falling back to llama-3.1-8b-instant...")
                    kw["model"] = "llama-3.1-8b-instant"
                    return client.chat.completions.create(**kw)
                else:
                    raise e

        completion = make_api_call(kwargs)
        assistant_message_obj = completion.choices[0].message

        # Check if the AI decided to use the Chrome browser tool
        if getattr(assistant_message_obj, "tool_calls", None):
            # Convert the Pydantic object strictly to avoid adding unsupported fields
            tool_calls_data = []
            for t in assistant_message_obj.tool_calls:
                tool_calls_data.append({
                    "id": t.id,
                    "type": "function",
                    "function": {
                        "name": t.function.name,
                        "arguments": t.function.arguments
                    }
                })
            messages.append({
                "role": "assistant",
                "content": assistant_message_obj.content,
                "tool_calls": tool_calls_data
            })
            
            for tool_call in assistant_message_obj.tool_calls:
                if tool_call.function.name == "web_search_background":
                    try:
                        args = json.loads(tool_call.function.arguments)
                        query = args.get("query")
                        print(f"🔍 [IGRIS] Searching the web for: {query}")
                        search_results = perform_web_search(query)
                        print(f"📄 [IGRIS] Search result preview: {search_results[:300]}")
                    except Exception as e:
                        search_results = f"Search error: {e}"
                        print(f"❌ [IGRIS] Search failed: {e}")
                        
                    # NOTE: 'name' field is NOT supported by Groq — only tool_call_id and content
                    messages.append({
                        "role": "tool",
                        "content": search_results,
                        "tool_call_id": tool_call.id
                    })
            
            # Second call to get final answer — reuse make_api_call for full error handling
            completion_after_tool = make_api_call({
                "model": active_model,
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 2048,
                "top_p": 0.9,
                "stream": False,
            })
            assistant_message = completion_after_tool.choices[0].message.content
        else:
            assistant_message = assistant_message_obj.content
            
            # Fallback: Sometimes the LLM outputs the JSON directly in the text instead of using the tool schema
            if assistant_message and '{"query"' in assistant_message:
                import re
                match = re.search(r'\{["\']query["\']:\s*["\']([^"\']+)["\']\}', assistant_message)
                if match:
                    query = match.group(1)
                    print(f"🔍 [IGRIS] Fallback parsing - Searching web for: {query}")
                    try:
                        search_results = perform_web_search(query)
                    except Exception as e:
                        search_results = f"Search error: {e}"
                        
                    # Append the model's text so far
                    messages.append({
                        "role": "assistant",
                        "content": assistant_message
                    })
                    # Append the search results as a user message
                    messages.append({
                        "role": "user",
                        "content": f"System message: Here are the web search results for '{query}':\n\n{search_results}\n\nPlease provide your final answer to my question based on these results."
                    })
                    
                    # Call API again
                    completion_after_tool = make_api_call({
                        "model": active_model,
                        "messages": messages,
                        "temperature": 0.7,
                        "max_tokens": 2048,
                        "top_p": 0.9,
                        "stream": False,
                    })
                    assistant_message = completion_after_tool.choices[0].message.content

        # Add assistant response to history
        add_to_conversation("assistant", assistant_message)

        # Convert markdown to HTML
        html_response = markdown.markdown(
            assistant_message,
            extensions=["fenced_code", "codehilite", "tables", "nl2br"],
        )

        return jsonify(
            {
                "response": html_response,
                "raw": assistant_message,
            }
        )

    except Exception as e:
        print(f"Error: {e}")
        return jsonify({"error": str(e)}), 500


def perform_web_search(query: str) -> str:
    """Robust multi-strategy web search using DuckDuckGo HTML and fallbacks."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
    }
    
    # Strategy 1: DuckDuckGo HTML (not Lite — the full HTML version)
    try:
        encoded_query = urllib.parse.quote_plus(query)
        url = f"https://html.duckduckgo.com/html/?q={encoded_query}"
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=8) as response:
            html = response.read().decode('utf-8', errors='ignore')
        
        snippets = []
        # Extract result snippets from DuckDuckGo HTML results
        # Pattern: <a class="result__snippet"> or <div class="result__snippet">
        snippet_pattern = re.compile(
            r'class=["\']result__snippet["\'][^>]*>(.*?)</(?:a|div|span)>',
            re.DOTALL | re.IGNORECASE
        )
        matches = snippet_pattern.findall(html)
        for m in matches[:5]:
            clean = re.sub(r'<[^>]+>', '', m).strip()
            clean = re.sub(r'\s+', ' ', clean)
            if len(clean) > 20:
                snippets.append(clean)
        
        # Also try extracting titles for context
        title_pattern = re.compile(
            r'class=["\']result__a["\'][^>]*>(.*?)</a>',
            re.DOTALL | re.IGNORECASE
        )
        titles = [re.sub(r'<[^>]+>', '', t).strip() for t in title_pattern.findall(html)[:5]]
        
        if snippets:
            result = f"🔍 Web search results for '{query}':\n\n"
            for i, (title, snippet) in enumerate(zip(titles, snippets), 1):
                result += f"{i}. {title}\n   {snippet}\n\n"
            return result
            
    except Exception as e:
        print(f"[Search Strategy 1 failed]: {e}")
    
    # Strategy 2: DuckDuckGo Lite (POST method)
    try:
        url = "https://lite.duckduckgo.com/lite/"
        data = urllib.parse.urlencode({'q': query, 'kl': 'in-en'}).encode('utf-8')
        req = urllib.request.Request(url, data=data, headers=headers)
        with urllib.request.urlopen(req, timeout=8) as response:
            html = response.read().decode('utf-8', errors='ignore')
        
        snippets = []
        # Try multiple class patterns used by DDG Lite
        for pattern in ['result-snippet', 'result__snippet', 'snippet']:
            if f'class="{pattern}"' in html or f"class='{pattern}'" in html:
                parts = re.split(f'class=["\']?{pattern}["\']?', html)
                for p in parts[1:6]:
                    raw = p.split('</')[0].split('>',1)[-1] if '>' in p else p
                    clean = re.sub(r'<[^>]+>', '', raw).strip()
                    clean = re.sub(r'\s+', ' ', clean)
                    if len(clean) > 20:
                        snippets.append(clean)
                if snippets:
                    break
        
        # Broad fallback — extract any table cell text
        if not snippets:
            td_matches = re.findall(r'<td[^>]*>(.*?)</td>', html, re.DOTALL)
            for td in td_matches:
                clean = re.sub(r'<[^>]+>', '', td).strip()
                clean = re.sub(r'\s+', ' ', clean)
                if len(clean) > 40 and len(clean) < 500:
                    snippets.append(clean)
            snippets = snippets[:5]
        
        if snippets:
            return f"🔍 Web search results for '{query}':\n" + "\n\n".join(f"- {s}" for s in snippets)
            
    except Exception as e:
        print(f"[Search Strategy 2 failed]: {e}")
    
    # Strategy 3: Wikipedia API for factual/sports queries
    try:
        wiki_query = urllib.parse.quote_plus(query.split('2026')[0].strip() if '2026' in query else query)
        wiki_url = f"https://en.wikipedia.org/w/api.php?action=opensearch&search={wiki_query}&limit=3&format=json"
        req = urllib.request.Request(wiki_url, headers=headers)
        with urllib.request.urlopen(req, timeout=6) as response:
            data = json.loads(response.read().decode('utf-8'))
        if data and len(data) >= 3 and data[2]:
            results = []
            for title, desc in zip(data[1], data[2]):
                if desc:
                    results.append(f"{title}: {desc}")
            if results:
                return f"📚 Reference info for '{query}':\n" + "\n".join(results)
    except Exception as e:
        print(f"[Search Strategy 3 failed]: {e}")
    
    today = datetime.now().strftime("%B %d, %Y")
    return (f"Search attempted for '{query}' on {today} but could not retrieve live results. "
            "Please answer based on your knowledge and note that this information may not be current.")


@app.route("/clear", methods=["POST"])
def clear():
    """Clear conversation history."""
    try:
        if os.path.exists(HISTORY_FILE):
            os.remove(HISTORY_FILE)
    except Exception:
        pass
    return jsonify({"status": "cleared"})


@app.route("/history", methods=["GET"])
def history():
    """Get conversation history."""
    hist = get_conversation_history()
    formatted_hist = []
    for msg in hist:
        if msg["role"] == "assistant":
            html_content = markdown.markdown(
                msg["content"],
                extensions=["fenced_code", "codehilite", "tables", "nl2br"],
            )
            formatted_hist.append({"role": "assistant", "content": html_content, "isHtml": True})
        else:
            formatted_hist.append({"role": msg["role"], "content": msg["content"], "isHtml": False})
    return jsonify({"conversation": formatted_hist})
# Ensure static directories exist
os.makedirs(os.path.join("static", "images"), exist_ok=True)

if __name__ == "__main__":
    print(f"\n⚔️  {ASSISTANT_NAME} AI Assistant is awakening...")
    print(f"🛡️  Serving {USER_NAME}")
    print(f"🌐 Open http://localhost:5000 in your browser\n")
    app.run(debug=True, host="0.0.0.0", port=5000)

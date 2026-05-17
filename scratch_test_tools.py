import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv(dotenv_path="d:/Igris/AI agent Igris/.env", override=True)
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

tools = [
    {
        "type": "function",
        "function": {
            "name": "search_web",
            "description": "Search the web for up-to-date information.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query to look up on the web."
                    }
                },
                "required": ["query"],
            },
        },
    }
]

messages = [{"role": "user", "content": "who is the prime minister of UK right now?"}]

response = client.chat.completions.create(
    model="llama-3.3-70b-versatile",
    messages=messages,
    tools=tools,
    tool_choice="auto"
)

message = response.choices[0].message
print("Tool calls:", getattr(message, 'tool_calls', None))
print("Content:", message.content)

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager
import time
from duckduckgo_search import DDGS

def visual_search_chrome(query):
    """
    Physically opens Google Chrome on the user's screen to create the visual "Ghost in the Machine" 
    effect, but securely uses DuckDuckGo API in the background to ensure NO scraping blockers stop IGRIS.
    """
    options = webdriver.ChromeOptions()
    options.add_experimental_option("detach", False)
    options.add_argument("--start-maximized")
    # Anti-bot detection to minimize visual interruption
    options.add_experimental_option("excludeSwitches", ["enable-automation"])
    options.add_experimental_option('useAutomationExtension', False)
    options.add_argument("--disable-blink-features=AutomationControlled")
    
    print(f"\n[SYSTEM] ⚔️ IGRIS is taking control of Chrome for: '{query}'")
    
    # 1. Background Search (Reliable data)
    background_results = ""
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=4))
            if results:
                background_results = "\n\n".join([f"Title: {r.get('title', '')}\nSnippet: {r.get('body', '')}" for r in results])
            else:
                background_results = "No recent data found on the internet."
    except Exception as e:
        background_results = f"Error during background web search: {e}"

    # 2. Visual Browser Act (The "Ghost" Effect)
    try:
        service = Service(ChromeDriverManager().install())
        driver = webdriver.Chrome(service=service, options=options)
        
        # Navigate to Google
        driver.get("https://www.google.com")
        time.sleep(1.5) # Let the user see it load
        
        # Try to locate search bar and type
        try:
            search_box = driver.find_element(By.NAME, "q")
            # Type the query character by character
            for char in query:
                search_box.send_keys(char)
                time.sleep(0.04) # Typing speed
                
            time.sleep(0.5)
            search_box.send_keys(Keys.RETURN)
            
            # Let the user stare at the Google page for a moment
            time.sleep(3.0) 
        except Exception:
            # If Google blocks the visual typing, just sleep so the window stays open a bit
            time.sleep(2.0)
            
        driver.quit()
    except Exception as e:
        print(f"[SYSTEM] Minor visual browser error (Ignored): {e}")
        # The AI doesn't care, we already have the background_results!
        pass

    print("[SYSTEM] ⚔️ IGRIS extracted information successfully.\n")
    return background_results

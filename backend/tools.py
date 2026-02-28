"""
tools.py — Mistral function-calling tool definitions + executors.
"""
import os
import httpx
from tavily import TavilyClient

# ─── Tool schemas (passed to Mistral) ────────────────────────────────────────

TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": (
                "Search the internet for current information, news, or facts. "
                "Use when you need up-to-date data not in your training."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query to look up.",
                    }
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_stock_price",
            "description": (
                "Get the current stock price or financial data for a given ticker symbol."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "symbol": {
                        "type": "string",
                        "description": "The stock ticker symbol, e.g. AAPL, TSLA, MSFT.",
                    }
                },
                "required": ["symbol"],
            },
        },
    },
]


# ─── Executors ────────────────────────────────────────────────────────────────


def web_search(query: str) -> str:
    """Hit Tavily search API and return a concise result string."""
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        return "Error: TAVILY_API_KEY not set."
    try:
        client = TavilyClient(api_key=api_key)
        response = client.search(query=query, max_results=3, search_depth="basic")
        results = response.get("results", [])
        if not results:
            return "No results found."
        parts = []
        for r in results:
            parts.append(f"- {r.get('title', '')}: {r.get('content', '')[:300]}")
        return "\n".join(parts)
    except Exception as e:
        return f"Search error: {e}"


def get_stock_price(symbol: str) -> str:
    """Hit Alpha Vantage GLOBAL_QUOTE endpoint and return a summary string."""
    api_key = os.getenv("ALPHAVANTAGE_API_KEY")
    if not api_key:
        return "Error: ALPHAVANTAGE_API_KEY not set."
    try:
        url = (
            f"https://www.alphavantage.co/query"
            f"?function=GLOBAL_QUOTE&symbol={symbol}&apikey={api_key}"
        )
        with httpx.Client(timeout=10) as client:
            data = client.get(url).json()
        quote = data.get("Global Quote", {})
        if not quote:
            return f"No data found for symbol {symbol}."
        price = quote.get("05. price", "N/A")
        change = quote.get("10. change percent", "N/A")
        return f"{symbol}: ${price} (change: {change})"
    except Exception as e:
        return f"Stock price error: {e}"


def execute_tool(name: str, args: dict) -> str:
    """Dispatch a tool call by name."""
    if name == "web_search":
        return web_search(args.get("query", ""))
    elif name == "get_stock_price":
        return get_stock_price(args.get("symbol", ""))
    else:
        return f"Unknown tool: {name}"

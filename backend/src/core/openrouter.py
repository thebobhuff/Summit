"""OpenRouter AI client wrapper for LLM operations."""

from typing import Any, AsyncIterator, Dict, List, Optional

import httpx

from src.core.config import get_settings


class OpenRouterClient:
    """Client for interacting with OpenRouter API."""

    def __init__(self, model: Optional[str] = None):
        """Initialize OpenRouter client.

        Args:
            model: Override default model. If None, uses settings default.
        """
        self.settings = get_settings()
        self.model = model or self.settings.ai_default_model
        self.base_url = self.settings.openrouter_base_url

    @property
    def headers(self) -> Dict[str, str]:
        """Get request headers for OpenRouter API."""
        return {
            "Authorization": f"Bearer {self.settings.openrouter_api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://summit.app",
            "X-Title": "Summit AI Assistant",
        }

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: Optional[int] = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        """Send a chat completion request.

        Args:
            messages: List of message dicts with 'role' and 'content'
            temperature: Sampling temperature (0-2)
            max_tokens: Maximum tokens to generate
            **kwargs: Additional parameters for the API

        Returns:
            API response as dict
        """
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
        }
        if max_tokens:
            payload["max_tokens"] = max_tokens
        payload.update(kwargs)

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/chat/completions",
                headers=self.headers,
                json=payload,
                timeout=60.0,
            )
            response.raise_for_status()
            return response.json()

    async def chat_completion_stream(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        **kwargs: Any,
    ) -> AsyncIterator[str]:
        """Stream a chat completion response.

        Args:
            messages: List of message dicts with 'role' and 'content'
            temperature: Sampling temperature (0-2)
            **kwargs: Additional parameters for the API

        Yields:
            Content chunks as they arrive
        """
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "stream": True,
        }
        payload.update(kwargs)

        async with httpx.AsyncClient() as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                headers=self.headers,
                json=payload,
                timeout=60.0,
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]
                        if data == "[DONE]":
                            break
                        import json

                        chunk = json.loads(data)
                        if chunk["choices"][0].get("delta", {}).get("content"):
                            yield chunk["choices"][0]["delta"]["content"]

    def get_content(self, response: Dict[str, Any]) -> str:
        """Extract content from a chat completion response.

        Args:
            response: API response dict

        Returns:
            The assistant's message content
        """
        return response["choices"][0]["message"]["content"]


def get_openrouter_client(model: Optional[str] = None) -> OpenRouterClient:
    """Factory function for OpenRouter client.

    Args:
        model: Optional model override

    Returns:
        Configured OpenRouterClient instance
    """
    return OpenRouterClient(model=model)

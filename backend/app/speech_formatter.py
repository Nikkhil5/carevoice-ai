"""Natural speech text formatter separating displayed markdown from spoken audio."""

import re


def format_for_speech(text: str) -> str:
    """Clean markdown, bullets, and formatting markers for natural TTS pronunciation."""
    if not text:
        return ""

    cleaned = text
    # Remove markdown bold/italic/code markers
    cleaned = re.sub(r"\*\*(.*?)\*\*", r"\1", cleaned)
    cleaned = re.sub(r"\*(.*?)\*", r"\1", cleaned)
    cleaned = re.sub(r"_(.*?)_", r"\1", cleaned)
    cleaned = re.sub(r"`(.*?)`", r"\1", cleaned)

    # Remove markdown headings and bullet prefixes
    cleaned = re.sub(r"(?m)^\s{0,3}#{1,6}\s+", "", cleaned)
    cleaned = re.sub(r"(?m)^\s*[-*•]\s+", "", cleaned)

    # Replace em-dashes and newlines with natural, brisk pauses (avoid double stops)
    cleaned = cleaned.replace("—", ", ").replace("–", ", ")
    cleaned = re.sub(r"\s*\n+\s*", ", ", cleaned)

    # Collapse extra spaces and punctuation
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    cleaned = re.sub(r",\s*,+", ",", cleaned)
    cleaned = re.sub(r"\.\.+", ".", cleaned)
    return cleaned

from google import genai
from google.genai import types

client = genai.Client()  # membaca GEMINI_API_KEY dari environment

hasil = client.models.generate_content(
    model="gemini-3.5-flash",
    contents="Jelaskan apa itu RAG dalam 3 kalimat.",
    config=types.GenerateContentConfig(
        system_instruction="Kamu asisten yang menjawab dalam bahasa Indonesia, singkat dan jelas.",
        max_output_tokens=1000,
    ),
)
print(hasil.text)
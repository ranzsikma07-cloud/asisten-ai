from google import genai
from google.genai import types

client = genai.Client()

chat = client.chats.create(
    model="gemini-3.5-flash",
    config=types.GenerateContentConfig(
        system_instruction="Kamu asisten belajar yang menjawab dalam bahasa Indonesia, singkat dan jelas.",
    ),
)

print("Chatbot siap. Ketik 'keluar' untuk berhenti.\n")

while True:
    pertanyaan = input("Kamu: ")
    if pertanyaan.strip().lower() == "keluar":
        break
    jawaban = chat.send_message(pertanyaan)
    print("Bot:", jawaban.text, "\n")
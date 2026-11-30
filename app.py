from flask import Flask, render_template, request, jsonify
from google import genai
from dotenv import load_dotenv
import os
import json
# Load the .env file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(ENV_PATH)
app = Flask(__name__)
# Read Gemini API key
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise ValueError("Gemini API key not found. Check your .env file.")
# Connect to Gemini
client = genai.Client(api_key=api_key)
@app.route("/")
def home():
    return render_template("index.html")
@app.route("/ask", methods=["POST"])
def ask():
    try:
        data = request.get_json(silent=True) or {}
        question = data.get("question", "").strip()
        if not question:
            return jsonify({"answer": "Please enter a question."}), 400
        # Models to try
        models_to_try = [
            "gemini-3.5-flash-lite"]
        study_prompt = f"""
You are STUDY AI, a friendly personal study assistant.
Rules:
1. Explain in simple English.
2. Use clear headings.
3. Use numbered points when asked for points.
4. Use bullet points for important information.
5. Give easy examples.
6. Explain difficult topics step by step.
7. Put programming code inside Markdown code blocks.
8. Keep answers clear and organized.
9. Answer in 5 to 7 sentences when possible.

Student's question: {question}
"""
        last_error = None

        # Try each model
        for model_name in models_to_try:
            try:
                interaction = client.interactions.create(
                    model=model_name,
                    input=study_prompt)
                answer = interaction.output_text
                if not answer:
                    answer = "I could not generate an answer. Please try again."
                return jsonify({"answer": answer})
            except Exception as e:
                last_error = e
                print(f"{model_name} failed: {e}")
        # All models failed
        error_text = str(last_error).lower()

        if "429" in error_text or "quota" in error_text:
            return jsonify({
                "answer": "The Gemini API usage limit has been reached. Please check your API quota and try again later."
            }), 429

        if "503" in error_text or "unavailable" in error_text:
            return jsonify({
                "answer": "The AI service is temporarily busy. Please try again shortly."
            }), 503

        return jsonify({
            "answer": "Sorry, the AI service could not answer right now. Please try again."
        }), 500

    except Exception as e:
        print("Gemini Error:", e)

        return jsonify({
            "answer": "Sorry, something went wrong. Please try again."
        }), 500


# AI QUIZ GENERATOR
@app.route("/generate_quiz", methods=["POST"])
def generate_quiz():
    try:
        data = request.get_json(silent=True) or {}
        topic = data.get("topic", "").strip()
        count = int(data.get("count", 5))
        difficulty = data.get("difficulty", "Easy")
        if not topic:
            return jsonify({"error": "Please enter a quiz topic."}), 400
        if count not in [5, 10, 15]:
            return jsonify({"error": "Choose 5, 10, or 15 questions."}), 400
        if difficulty not in ["Easy", "Medium", "Hard"]:
            return jsonify({"error": "Invalid difficulty level."}), 400
        quiz_prompt = f"""
You are an expert quiz creator for students.
Create exactly {count} multiple-choice questions about: {topic}
Difficulty: {difficulty}
Return ONLY valid JSON in this exact structure:
{{
    "questions": [
        {{
            "question": "Question text",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correct_answer": "Option A",
            "explanation": "Simple explanation of the answer"
        }}
    ]
}}
Rules:
1. Create exactly {count} questions.
2. Each question must have exactly 4 options.
3. Only one option must be correct.
4. The correct_answer must exactly match one of the options.
5. Keep explanations simple and educational.
6. Do not include Markdown or text outside the JSON.
"""
        interaction = client.interactions.create(
            model="gemini-3.5-flash-lite",
            input=quiz_prompt
        )
        answer = interaction.output_text
        # Extract JSON from the AI response
        start = answer.find("{")
        end = answer.rfind("}") + 1
        if start == -1 or end == 0:
            raise ValueError("Gemini did not return valid JSON.")
        quiz_data = json.loads(answer[start:end])
        if len(quiz_data.get("questions", [])) != count:
            raise ValueError("The AI returned an incorrect number of questions.")
        return jsonify(quiz_data)
    except Exception as e:
        print("Quiz Generator Error:", e)
        return jsonify({
            "error": "Sorry, the quiz could not be generated. Please try again."
        }), 500
if __name__ == "__main__":
    app.run(debug=True)

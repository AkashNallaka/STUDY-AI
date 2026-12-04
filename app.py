from flask import Flask, render_template, request, jsonify, redirect, url_for, flash
from google import genai
from dotenv import load_dotenv
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from flask_sqlalchemy import SQLAlchemy
from authlib.integrations.flask_client import OAuth
from werkzeug.security import generate_password_hash, check_password_hash
import os
import json
# Load the .env file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(ENV_PATH)
app = Flask(__name__)
# Login and database configuration
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "development-secret-change-this")
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///study_ai.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
# Initialize database
db = SQLAlchemy(app)
# Initialize login manager
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = "login"
# Initialize Google OAuth
oauth = OAuth(app)
# Google Sign-In configuration
oauth.register(
    name="google",
    client_id=os.getenv("GOOGLE_CLIENT_ID"),
    client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_kwargs={
        "scope": "openid email profile"
    }
)
# Read Gemini API key
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise ValueError("Gemini API key not found. Check your .env file.")
# Connect to Gemini
client = genai.Client(api_key=api_key)
# User database model
class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=True)
    google_id = db.Column(db.String(150), unique=True, nullable=True)
# Load logged-in user
@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))
# Create database tables
with app.app_context():
    db.create_all()
# Student Registration
# Student Login
@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        user = User.query.filter_by(email=email).first()
        if user and user.password_hash and check_password_hash(
            user.password_hash, password
        ):
            login_user(user)
            return redirect(url_for("home"))
        flash("Invalid email or password. Please try again.")
        return redirect(url_for("login"))
    return render_template("login.html")
# Student Logout
@app.route("/logout")
@login_required
def logout():
    logout_user()
    flash("You have successfully logged out.")
    return redirect(url_for("login"))
# Google Sign-In
@app.route("/google/login")
def google_login():
    redirect_uri = url_for(
        "google_callback",
        _external=True
    )
    return oauth.google.authorize_redirect(redirect_uri)
@app.route("/google/callback")
def google_callback():
    token = oauth.google.authorize_access_token()

    user_info = token.get("userinfo")

    if not user_info:
        user_info = oauth.google.userinfo()
    if not user_info or not user_info.get("email_verified"):
        flash("Google email verification failed.")
        return redirect(url_for("login"))
    google_id = user_info["sub"]
    email = user_info["email"].strip().lower()
    name = user_info.get("name") or email.split("@")[0]
    user = User.query.filter_by(google_id=google_id).first()
    if not user:
        user = User.query.filter_by(email=email).first()
        if user:
            user.google_id = google_id
        else:
            user = User(
                name=name,
                email=email,
                google_id=google_id
            )
            db.session.add(user)
        db.session.commit()
    login_user(user)
    return redirect(url_for("home"))
@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not name or not email or not password:
            flash("Please fill in all fields.")
            return redirect(url_for("register"))
        if len(password) < 8:
            flash("Password must contain at least 8 characters.")
            return redirect(url_for("register"))
        existing_user = User.query.filter_by(email=email).first()
        if existing_user:
            flash("This email is already registered. Please sign in.")
            return redirect(url_for("register"))
        new_user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password)
        )
        db.session.add(new_user)
        db.session.commit()
        flash("Account created successfully! Please sign in.")
        return redirect(url_for("login"))
    return render_template("register.html")
@app.route("/")
@login_required
def home():
    return render_template("index.html")
@app.route("/ask", methods=["POST"])
@login_required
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
@login_required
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

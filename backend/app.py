from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import json
import os
import uuid

app = Flask(__name__)
CORS(app)

DATA_FILE = "transactions.json"
USERS_FILE = "users.json"

# in-memory: token -> username
TOKENS = {}


# ---------- helpers ----------

def load_transactions():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []


def save_transactions(transactions):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(transactions, f, indent=2)


def load_users():
    if not os.path.exists(USERS_FILE):
        return {}
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return {}


def save_users(users):
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2)


def get_user_from_token(req):
    auth = req.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    token = auth.split(" ", 1)[1].strip()
    return TOKENS.get(token)


# ---------- auth routes ----------

@app.post("/api/register")
def register():
    data = request.json or {}
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not password:
        return jsonify({"error": "username and password required"}), 400

    users = load_users()
    if username in users:
        return jsonify({"error": "username already exists"}), 400

    users[username] = {
        "password_hash": generate_password_hash(password)
    }
    save_users(users)

    return jsonify({"message": "registered"}), 201


@app.post("/api/login")
def login():
    data = request.json or {}
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    users = load_users()
    user = users.get(username)

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "invalid credentials"}), 401

    token = str(uuid.uuid4())
    TOKENS[token] = username

    return jsonify({"token": token, "username": username}), 200


# ---------- transactions routes ----------

@app.get("/api/transactions")
def get_transactions():
    username = get_user_from_token(request)
    if not username:
        return jsonify({"error": "unauthorized"}), 401

    transactions = load_transactions()
    user_tx = [t for t in transactions if t.get("user") == username]
    return jsonify(user_tx), 200


@app.post("/api/transactions")
def add_transaction():
    username = get_user_from_token(request)
    if not username:
        return jsonify({"error": "unauthorized"}), 401

    data = request.json or {}

    amount = data.get("amount")
    t_type = data.get("type")
    category = data.get("category", "")
    note = data.get("note", "")

    if amount is None or t_type not in ["income", "expense"]:
        return jsonify({"error": "amount and type (income/expense) are required"}), 400

    try:
        amount = float(amount)
    except ValueError:
        return jsonify({"error": "amount must be a number"}), 400

    transactions = load_transactions()

    new_transaction = {
        "id": len(transactions) + 1,
        "user": username,
        "amount": amount,
        "type": t_type,
        "category": category,
        "note": note,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "active": True,
    }

    transactions.append(new_transaction)
    save_transactions(transactions)

    return jsonify(new_transaction), 201


@app.delete("/api/transactions/<int:tx_id>")
def delete_transaction(tx_id):
    username = get_user_from_token(request)
    if not username:
        return jsonify({"error": "unauthorized"}), 401

    transactions = load_transactions()
    found = False
    updated = []

    for t in transactions:
        if t["id"] == tx_id and t.get("user") == username:
            found = True
            continue
        updated.append(t)

    if not found:
        return jsonify({"error": "transaction not found"}), 404

    save_transactions(updated)
    return jsonify({"message": "deleted"}), 200


@app.post("/api/transactions/clear")
def clear_transactions():
    username = get_user_from_token(request)
    if not username:
        return jsonify({"error": "unauthorized"}), 401

    transactions = load_transactions()
    for t in transactions:
        if t.get("user") == username and t.get("active", True):
            t["active"] = False

    save_transactions(transactions)
    return jsonify({"message": "cleared"}), 200


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="127.0.0.1", port=port, debug=True)

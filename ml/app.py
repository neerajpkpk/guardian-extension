from flask import Flask, request, jsonify
import joblib
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

model = joblib.load("guardian_text_ml_model.pkl")

@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()

    # Empty input safety
    if not text:
        return jsonify({
            "label": "SAFE",
            "confidence": 0.0,
            "risk": "low"
        })

    try:
        # ML prediction
        pred = model.predict([text])[0]
        probs = model.predict_proba([text])[0]
        confidence = float(max(probs))

        # 🔥 YAHI PAR AAPKA RISK LOGIC PASTE HOTA HAI
        risk = "low"
        if pred == "CRITICAL" and confidence >= 0.8:
            risk = "high"
        elif pred != "SAFE":
            risk = "medium"

        # Final response
        return jsonify({
            "label": pred,
            "confidence": confidence,
            "risk": risk
        })

    except Exception:
        # Fail-open
        return jsonify({
            "label": "SAFE",
            "confidence": 0.0,
            "risk": "low"
        })

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)

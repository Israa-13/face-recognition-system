import io, base64, traceback
import cv2
import numpy as np
from PIL import Image
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

from camera import Camera, generate_frames
from face_engine import detect_and_embed, save_user, identify
from augment import augment_face

from flask.json.provider import DefaultJSONProvider

class NumpyJSONProvider(DefaultJSONProvider):
    def default(self, obj):
        if isinstance(obj, np.integer): return int(obj)
        if isinstance(obj, np.floating): return float(obj)
        if isinstance(obj, np.ndarray): return obj.tolist()
        return super().default(obj)

app = Flask(__name__)
app.json_provider_class = NumpyJSONProvider
app.json = NumpyJSONProvider(app)
CORS(app)

# ── Video stream ─────────────────────────────────────────
@app.route("/stream")
def stream():
    cam = Camera.get_instance()
    return Response(generate_frames(cam),
                    mimetype="multipart/x-mixed-replace; boundary=frame")

# ── Capture a frame and return face crop ─────────────────
@app.route("/capture", methods=["POST"])
def capture():
    cam = Camera.get_instance()
    frame = cam.get_frame()
    if frame is None:
        return jsonify({"error": "Camera not available"}), 500

    pil_img = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    face_pil, emb = detect_and_embed(pil_img)

    if face_pil is None:
        return jsonify({"success": False, "message": "No face detected. Please centre your face."})

    # Return face crop as base64 for preview
    buf = io.BytesIO()
    face_pil.save(buf, format="JPEG")
    b64 = base64.b64encode(buf.getvalue()).decode()

    return jsonify({
        "success": True,
        "face_preview": f"data:image/jpeg;base64,{b64}",
        "embedding": emb.tolist()      # sent back, stored client-side during registration
    })

# ── Register user ─────────────────────────────────────────
@app.route("/register", methods=["POST"])
def register():
    data = request.json
    name = data.get("name", "").strip()
    raw_embeddings = data.get("embeddings", [])

    if not name:
        return jsonify({"error": "Name is required"}), 400
    if len(raw_embeddings) < 3:
        return jsonify({"error": "Need at least 3 face captures"}), 400

    try:
        # Augment: re-run augmentation on captured frames to expand dataset
        # embeddings come pre-computed from client captures
        emb_arrays = [np.array(e) for e in raw_embeddings]
        save_user(name, emb_arrays)
        return jsonify({"success": True, "message": f"User '{name}' registered successfully!"})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

# ── Login: identify from live frame ──────────────────────
@app.route("/login", methods=["POST"])
def login():
    cam = Camera.get_instance()
    frame = cam.get_frame()
    if frame is None:
        return jsonify({"error": "Camera not available"}), 500

    pil_img = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    _, emb = detect_and_embed(pil_img)

    if emb is None:
        return jsonify({"success": False, "message": "No face detected"})

    name, score = identify(emb)
    if name == "Unknown":
        return jsonify({"success": False, "message": "Face not recognised", "score": score})

    return jsonify({"success": True, "name": name, "score": score})


## an endpoint to detect whether a face is within the frame
@app.route("/detect", methods=["POST"])
def detect():
    """Lightweight check — just returns whether a face is visible."""
    cam = Camera.get_instance()
    frame = cam.get_frame()
    if frame is None:
        return jsonify({"face_detected": False})
    pil_img = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    face_pil, _ = detect_and_embed(pil_img)
    return jsonify({"face_detected": face_pil is not None})



# ── Release camera on shutdown ────────────────────────────
@app.route("/release", methods=["POST"])
def release():
    Camera.get_instance().release()
    return jsonify({"success": True})

if __name__ == "__main__":
    app.run(debug=True, port=5000, threaded=True)
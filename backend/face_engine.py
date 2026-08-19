import os, json
import numpy as np
import torch
import torch.nn.functional as F
from torchvision import transforms
from torchvision.models import resnet50, ResNet50_Weights
from facenet_pytorch import MTCNN
from PIL import Image

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
DB_DIR = os.path.join(os.path.dirname(__file__), "database")
EMB_DIR = os.path.join(DB_DIR, "embeddings")
USERS_JSON = os.path.join(DB_DIR, "users.json")
THRESHOLD = 0.55

os.makedirs(EMB_DIR, exist_ok=True)
if not os.path.exists(USERS_JSON):
    with open(USERS_JSON, "w") as f:
        json.dump({}, f)

# ── Models ───────────────────────────────────────────────
mtcnn = MTCNN(image_size=112, margin=20, keep_all=False,
              min_face_size=60, device=DEVICE)

class EmbeddingModel(torch.nn.Module):
    def __init__(self):
        super().__init__()
        backbone = resnet50(weights=ResNet50_Weights.DEFAULT)
        self.features = torch.nn.Sequential(*list(backbone.children())[:-1])
        self.head = torch.nn.Linear(2048, 512)

    def forward(self, x):
        x = self.features(x)
        x = torch.flatten(x, 1)
        return F.normalize(self.head(x), dim=1)

embedding_model = EmbeddingModel().to(DEVICE).eval()

_transform = transforms.Compose([
    transforms.Resize((112, 112)),
    transforms.ToTensor(),
    transforms.Normalize([0.5, 0.5, 0.5], [0.5, 0.5, 0.5])
])

# ── Helpers ──────────────────────────────────────────────
def detect_and_embed(pil_image):
    """Detect face in PIL image, return (cropped_face_PIL, embedding_np) or (None, None)."""
    face_tensor = mtcnn(pil_image)          # returns (3,112,112) tensor or None
    if face_tensor is None:
        return None, None
    inp = face_tensor.unsqueeze(0).to(DEVICE)
    with torch.no_grad():
        emb = embedding_model(inp).squeeze(0).cpu().numpy()
    face_pil = transforms.ToPILImage()(((face_tensor + 1) / 2).clamp(0, 1))
    return face_pil, emb

def cosine_sim(a, b):
    a = a / (np.linalg.norm(a) + 1e-8)
    b = b / (np.linalg.norm(b) + 1e-8)
    return float(np.dot(a, b))

# ── Database ops ─────────────────────────────────────────
def load_users():
    with open(USERS_JSON) as f:
        return json.load(f)

def save_user(name, embeddings: list):
    """Store mean embedding for a user."""
    mean_emb = np.mean(embeddings, axis=0)
    npy_path = os.path.join(EMB_DIR, f"{name}.npy")
    np.save(npy_path, mean_emb)
    users = load_users()
    users[name] = f"{name}.npy"
    with open(USERS_JSON, "w") as f:
        json.dump(users, f, indent=2)

def identify(query_emb):
    """Return (name, score) or ('Unknown', score)."""
    users = load_users()
    best_name, best_score = "Unknown", -1.0
    for name, fname in users.items():
        ref = np.load(os.path.join(EMB_DIR, fname))
        score = cosine_sim(query_emb, ref)
        if score > best_score:
            best_score = score
            best_name = name
    if best_score < THRESHOLD:
        return "Unknown", round(best_score, 3)
    return best_name, round(best_score, 3)
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
import random

def augment_face(pil_image, n=12):
    """
    Given one cropped face PIL image, return n augmented versions
    plus the original — simulating varied lighting/angle conditions.
    """
    results = [pil_image]
    img = np.array(pil_image)

    for _ in range(n):
        aug = Image.fromarray(img.copy())

        # Random horizontal flip
        if random.random() > 0.5:
            aug = aug.transpose(Image.FLIP_LEFT_RIGHT)

        # Brightness & contrast jitter
        aug = ImageEnhance.Brightness(aug).enhance(random.uniform(0.7, 1.3))
        aug = ImageEnhance.Contrast(aug).enhance(random.uniform(0.8, 1.2))

        # Slight rotation (±15°)
        angle = random.uniform(-15, 15)
        aug = aug.rotate(angle, resample=Image.BILINEAR, fillcolor=(128, 128, 128))

        # Optional slight blur (simulate motion/distance)
        if random.random() > 0.7:
            aug = aug.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.3, 1.0)))

        results.append(aug)

    return results
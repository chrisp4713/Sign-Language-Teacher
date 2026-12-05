# Datasets

## Start here: static letters (MVP)

**Kaggle "ASL Alphabet" (grassknoted)**: ~87,000 images, A-Z plus `del`, `space`, `nothing`.
https://www.kaggle.com/datasets/grassknoted/asl-alphabet
```bash
pip install kaggle   # needs a Kaggle account + API token in ~/.kaggle/kaggle.json
kaggle datasets download -d grassknoted/asl-alphabet -p backend/data/raw --unzip
```
Caveats: single signer, uniform backgrounds, J and Z shown as static poses (they are motion signs).

**Larger, more varied alphabet set**: a ~223,000-image Kaggle alphabet dataset with more background, lighting and hand-position variation was used in a Stanford CS231N project to fix real-time generalization problems. Search Kaggle for "ASL alphabet" and compare, and check each one's license.

**Sign Language MNIST** (Kaggle, `datamunge`): 28x28 grayscale, 24 letters. Too low-resolution for MediaPipe landmarks; only useful for CNN experiments.

## Next: words and motion signs (phase 2)

**ASL Citizen** (Microsoft Research): ~84k videos, 2,731 signs, 52 signers, collected with consent. Best fit for a common-words vocabulary: pick your 20-30 words (hello, thank you, yes, no, help, please ...) and extract landmark sequences from those videos.
https://www.microsoft.com/en-us/research/project/asl-citizen/ (zip is ~43 GB)
**License: non-commercial research use only, and you may not redistribute the data.** Fine for a class project; don't commit it to GitHub, and read the license before anything beyond coursework.

**WLASL** (word-level ASL, ~2,000 glosses, videos sourced from the web) and **MS-ASL** are the other common isolated-sign benchmarks. Many source videos have since gone offline, and licenses are restrictive, so treat these as backups.

**Your own recordings** (the Collect tab) are the highest-value data for the demo, because the model then matches your camera and hands.

## Suggested path

1. Kaggle ASL Alphabet + team Collect recordings -> letters (numbers 0-9 via your own recordings; several digits share handshapes with letters)
2. ASL Citizen subset (20-30 words) -> landmark sequences -> LSTM/GRU
3. Continuous signing stays out of scope for the class project

## Bundled models

The alphabet model covers the 24 static letters in the first three lessons. The
digit model covers the string labels 0 through 9. The six greeting keys are
placeholders. J, Z and the planned words require motion, location or additional
hand information beyond this single-frame input. HELP requires a second hand.
Keep those labels out of scored exercises until a suitable model exists.

| Evaluation set | Training source rows | Held-out source rows | Top-1 accuracy |
| --- | ---: | ---: | ---: |
| Alphabet image landmarks | 4,188 | 1,048 | 97.42% |
| Alphabet webcam landmarks | 5,162 | 5,336 | 83.39% |
| Digit webcam landmarks | 4,700 | 1,201 | 100.00% |

Image rows use a stratified split. Webcam rows reserve the final fifth per
class with a gap before the test frames. Each held-out sample was scored in
both mirror orientations. The datasets lack signer IDs and adjacent frames
can be similar. Accuracy on a new signer or on the team's cameras is unknown.
The most frequent webcam letter errors were U read as H and D read as P.

To rebuild from the repository root in the backend environment:

```bash
curl -fL https://raw.githubusercontent.com/harshittt15/sign-language-translator/2dbc644694b0283af1f5938a84596b8797af2d6a/data/processed/asl_alphabet_landmarks.csv -o backend/data/alphabet.csv
curl -fL https://raw.githubusercontent.com/BoraErenErdem/Sign-Language-Recognition/3204787da744a498cedc4f38be87ed01a4888038/experiments/letter_recognition/dataset/asl_landmarks.csv -o backend/data/webcam.csv
git clone https://github.com/mtkyaw04/asl-static-sign-recognition.git backend/data/raw/digit-source
git -C backend/data/raw/digit-source checkout e39704bf2dd2b64b4f2f650832b339c38d81d2de
cd backend
OPENBLAS_NUM_THREADS=1 python -m scripts.train_alphabet data/alphabet.csv data/webcam.csv
OPENBLAS_NUM_THREADS=1 python -m scripts.train_digits data/raw/digit-source/dataset_landmarks
```

The alphabet image landmarks were extracted from the grassknoted Kaggle ASL
Alphabet photos. The other two sources are separately recorded webcam data.
The digit source records XY only. The digit pipeline projects the same
wrist-relative hand onto the image plane and rescales by the projected
wrist-to-middle-knuckle distance for both training and inference.

The Numbers lesson reference diagrams show the 21 recorded hand landmarks for
each digit. Each diagram uses the sample nearest the median centered and scaled
pose from that digit's pinned mtkyaw04 recording file above.

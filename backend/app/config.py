"""Tunable rules for progress tracking. Override with environment variables."""
import os

# A quiz counts as passed (and the lesson as completed) at or above this score ratio.
PASS_RATIO = float(os.getenv("PASS_RATIO", "0.7"))
# A sign counts as "learned" after this many correct attempts.
LEARNED_MIN_CORRECT = int(os.getenv("LEARNED_MIN_CORRECT", "3"))
# A sign counts as "struggling" with at least this many attempts and accuracy below the max.
STRUGGLE_MIN_ATTEMPTS = int(os.getenv("STRUGGLE_MIN_ATTEMPTS", "5"))
STRUGGLE_MAX_ACCURACY = float(os.getenv("STRUGGLE_MAX_ACCURACY", "0.6"))

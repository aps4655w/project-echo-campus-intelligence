"""Vectorize report text and compare meaning without sending raw text to an LLM.

The small TF-IDF model is the deploy-safe default. Set ECHO_NLP_MODEL and install
requirements-advanced.txt to use a Sentence Transformers model locally.
"""
from __future__ import annotations

import os
import re
from typing import Iterable

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

_STOP = {"the", "a", "an", "is", "are", "in", "at", "on", "to", "of", "for", "and", "it", "my", "our", "keeps", "very"}
_model = None


def _clean(text: str) -> str:
    text = text.lower().replace("wi-fi", "wifi").replace("wi fi", "wifi")
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def text_similarity_matrix(texts: Iterable[str]) -> list[list[float]]:
    items = [_clean(t) for t in texts]
    if len(items) < 2:
        return [[1.0] for _ in items]
    model_name = os.getenv("ECHO_NLP_MODEL")
    if model_name:
        try:
            from sentence_transformers import SentenceTransformer
            global _model
            if _model is None:
                _model = SentenceTransformer(model_name)
            vectors = _model.encode(items, normalize_embeddings=True)
            return cosine_similarity(vectors).tolist()
        except Exception:
            # The app remains available if an optional model cannot load.
            pass
    try:
        vectorizer = TfidfVectorizer(stop_words=list(_STOP), ngram_range=(1, 2), sublinear_tf=True)
        vectors = vectorizer.fit_transform(items)
        return cosine_similarity(vectors).tolist()
    except ValueError:
        return [[1.0 if i == j else 0.0 for j in range(len(items))] for i in range(len(items))]


def pair_similarity(left: str, right: str) -> float:
    matrix = text_similarity_matrix([left, right])
    return float(matrix[0][1])

# backend/main.py
from typing import List, Optional
import math
import os
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datasets import Dataset
from dotenv import load_dotenv

from ragas import evaluate
from ragas.metrics import (
    answer_correctness,
    answer_relevancy,
    faithfulness,
    context_precision,
    context_recall,
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Load environment variables from .env file
load_dotenv()

# Verify API key is loaded (optional - for debugging)
if not os.getenv("OPENAI_API_KEY"):
    logger.warning("OPENAI_API_KEY not found in environment variables!")

app = FastAPI(title="RAGAS RAG Demo")

# Allow local frontend to talk to backend (adjust origins as needed)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class EvaluateRequest(BaseModel):
    question: str
    contexts: List[str]
    answer: str
    reference: Optional[str] = None


@app.post("/api/evaluate")
async def evaluate_ragas(req: EvaluateRequest):
    """
    Evaluate a single RAG example with RAGAS, using the given fields.
    """
    logger.info(f"Received evaluation request for question: {req.question[:50]}...")

    # Build a single-row dataset - use 'ground_truth' for ragas 0.1.9
    row = {
        "question": req.question,
        "contexts": req.contexts,
        "answer": req.answer,
    }
    if req.reference:
        row["ground_truth"] = req.reference

    dataset = Dataset.from_list([row])

    # If we have ground_truth, run all metrics;
    # otherwise, only metrics that don't need ground_truth
    if req.reference:
        metric_list = [
            answer_correctness,
            answer_relevancy,
            faithfulness,
            context_precision,
            context_recall,
        ]
    else:
        metric_list = [
            answer_relevancy,
            faithfulness,
            context_precision,
        ]

    logger.info(f"Running evaluation with metrics: {[m.name for m in metric_list]}")

    results = evaluate(dataset, metrics=metric_list)

    logger.info(f"Raw evaluation results: {results}")

    # For ragas 0.1.9, access scores directly from the result object
    # The result has a dictionary-like structure
    scores_dict = dict(results)
    
    logger.info(f"Scores dictionary: {scores_dict}")
    
    # Handle NaN/Inf values - replace with None for JSON serialization
    clean_scores = {}
    for key, value in scores_dict.items():
        if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
            logger.warning(f"Metric '{key}' has invalid value: {value}, replacing with None")
            clean_scores[key] = None
        else:
            clean_scores[key] = value

    logger.info(f"Clean scores being returned: {clean_scores}")

    return {
        "scores": clean_scores,
        "metrics_used": list(clean_scores.keys()),
        "input_echo": row,
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


# Run with:
#   uvicorn backend.main:app --reload
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

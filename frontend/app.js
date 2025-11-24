// frontend/app.js

const API_BASE = "http://localhost:8000"; // adjust if needed

const scenarioTemplates = {
  baseline: {
    label: "1. Correct context & correct answer",
    question: "What is Mike's favorite color?",
    contexts: [
      "Mike loves the color pink more than any other color."
    ],
    answer: "Mike's favorite color is pink.",
    reference: "Pink"
  },
  wrong_context: {
    label: "2. Wrong context → answer from wrong context",
    question: "What is Mike's favorite color?",
    contexts: [
      "Vienna is the capital of Austria."
    ],
    // Similar to your Scenario 2
    answer: "The context does not provide information about Mike's favorite color.",
    reference: "Pink"
  },
  correct_answer_wrong_context: {
    label: "3. Correct answer but wrong context",
    question: "What is Mike's favorite color?",
    contexts: [
      "Vienna is the capital of Austria."
    ],
    // Similar to your Scenario 3
    answer: "Mike's favorite color is pink!",
    reference: "Pink"
  },
  no_ground_truth: {
    label: "4. No ground truth (reference omitted)",
    question: "What is Mike's favorite color?",
    contexts: [
      "Mike loves the color pink more than any other color."
    ],
    answer: "Mike's favorite color is pink.",
    reference: "" // deliberately blank → backend will skip reference-based metrics
  }
};

function getEl(id) {
  return document.getElementById(id);
}

function loadScenario(name) {
  const s = scenarioTemplates[name];
  if (!s) return;

  getEl("question").value = s.question;
  getEl("contexts").value = s.contexts.join("\n");
  getEl("answer").value = s.answer;
  getEl("reference").value = s.reference;
}

async function evaluate() {
  const statusEl = getEl("status");
  const scoresContainer = getEl("scoresContainer");
  const scoresJson = getEl("scoresJson");

  const question = getEl("question").value.trim();
  const contextsRaw = getEl("contexts").value.trim();
  const answer = getEl("answer").value.trim();
  const reference = getEl("reference").value.trim();

  if (!question || !contextsRaw || !answer) {
    statusEl.textContent = "Question, context(s), and answer are required.";
    statusEl.style.color = "#f97373";
    return;
  }

  const contexts = contextsRaw
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const payload = {
    question,
    contexts,
    answer,
    reference: reference || null
  };

  statusEl.textContent = "Evaluating...";
  statusEl.style.color = "#a5b4fc";

  try {
    const res = await fetch(`${API_BASE}/api/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const scores = data.scores || {};

    // Render cards
    scoresContainer.innerHTML = "";
    const metricNames = Object.keys(scores);

    if (metricNames.length === 0) {
      scoresContainer.innerHTML =
        '<p class="placeholder">No metrics returned. Check backend configuration.</p>';
    } else {
      metricNames.forEach((name) => {
        const value = scores[name];
        const percent = Math.round(value * 100);

        const row = document.createElement("div");
        row.className = "metric-row";

        const header = document.createElement("div");
        header.className = "metric-header";

        const nameSpan = document.createElement("span");
        nameSpan.textContent = name;

        const valueSpan = document.createElement("span");
        valueSpan.className = "value";
        valueSpan.textContent = value.toFixed(4);

        header.appendChild(nameSpan);
        header.appendChild(valueSpan);

        const bar = document.createElement("div");
        bar.className = "metric-bar";

        const fill = document.createElement("div");
        fill.className = "metric-bar-fill";
        fill.style.width = `${percent}%`;

        bar.appendChild(fill);

        row.appendChild(header);
        row.appendChild(bar);

        scoresContainer.appendChild(row);
      });
    }

    scoresJson.textContent = JSON.stringify(scores, null, 2);
    statusEl.textContent = "Evaluation complete.";
    statusEl.style.color = "#4ade80";
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Error during evaluation. Check console / backend.";
    statusEl.style.color = "#f97373";
    scoresContainer.innerHTML =
      '<p class="placeholder">Error while fetching RAGAS scores.</p>';
    scoresJson.textContent = "{}";
  }
}

// Wire up events
document.addEventListener("DOMContentLoaded", () => {
  const scenarioSelect = getEl("scenario");
  const loadBtn = getEl("loadScenarioBtn");
  const evalBtn = getEl("evaluateBtn");

  // Load default scenario on page load
  loadScenario(scenarioSelect.value);

  loadBtn.addEventListener("click", () => {
    loadScenario(scenarioSelect.value);
  });

  evalBtn.addEventListener("click", (e) => {
    e.preventDefault();
    evaluate();
  });
});

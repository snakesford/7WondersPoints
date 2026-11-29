function renderScores(elementId, scores) {
  const list = document.getElementById(elementId);

  list.innerHTML = scores.map((player, index) => `
    <li class="score-row">
      <span class="rank">${String(index + 1).padStart(2, "0")}</span>
      <span class="player-name">${player.name}<span class="player-wonder">${player.wonder}</span></span>
      <span class="score">${player.score}<span class="score-unit">pts</span></span>
    </li>
  `).join("");
}

function renderChart(categories) {
  const chart = document.getElementById("score-chart");
  const legend = document.getElementById("chart-legend");
  let start = 0;

  const slices = categories.map((category) => {
    const end = start + category.value;
    const slice = `${category.color} ${start}% ${end}%`;
    start = end;
    return slice;
  });

  chart.style.background = `conic-gradient(${slices.join(", ")})`;
  chart.setAttribute(
    "aria-label",
    `Pie chart: ${categories.map(({ name, value }) => `${name} ${value}%`).join(", ")}`
  );

  legend.innerHTML = categories.map((category) => `
    <li class="legend-item">
      <span class="legend-swatch" style="background-color: ${category.color}"></span>
      <span>${category.name}</span>
      <span class="legend-value">${category.value}%</span>
    </li>
  `).join("");
}

async function loadScores() {
  const response = await fetch("./scores.json");

  if (!response.ok) {
    throw new Error(`Could not load scores.json (${response.status})`);
  }

  const data = await response.json();

  if (!Array.isArray(data.players) || !Array.isArray(data.categories)) {
    throw new Error("scores.json must include players and categories arrays");
  }

  const rankedPlayers = [...data.players].sort((a, b) => b.score - a.score);
  renderScores("high-scores", rankedPlayers.slice(0, 5));
  renderScores("low-scores", rankedPlayers.slice(-5).reverse());
  renderChart(data.categories);
}

loadScores().catch((error) => {
  const errorMessage = document.getElementById("score-error");
  errorMessage.hidden = false;
  errorMessage.textContent = `Scores could not be loaded. ${error.message}`;
});

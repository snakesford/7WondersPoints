const pointFields = [
  "wonderPoints",
  "coinPoints",
  "militaryPoints",
  "civilPoints",
  "commercePoints",
  "scientificPoints",
  "guildPoints",
];
const scoreRows = [
  { field: "wonderPoints", label: "Wonder", icon: "◆", style: "wonder" },
  { field: "coinPoints", label: "Coins", icon: "●", style: "coins" },
  { field: "militaryPoints", label: "Military", icon: "⬟", style: "military" },
  { field: "scientificPoints", label: "Science", icon: "▮", style: "science" },
  { field: "commercePoints", label: "Commerce", icon: "○", style: "commerce" },
  { field: "civilPoints", label: "Civilian", icon: "▲", style: "civil" },
  { field: "guildPoints", label: "Guilds", icon: "★", style: "guild" },
];
let games = [];
let categories = [];
let editingGameId = null;
let scoresLoaded = false;

function renderScorecard() {
  const table = document.getElementById("scorecard");
  const playerColumns = Array.from({ length: 7 }, (_, index) => `
    <th scope="col">
      <input class="player-name-input" type="text" maxlength="40" aria-label="Player ${index + 1} name" data-player-name="${index}">
    </th>
  `).join("");
  const categoryRows = scoreRows.map((row) => `
    <tr>
      <th scope="row" class="category-cell category-${row.style}" aria-label="${row.label} points">
        <span class="category-icon" aria-hidden="true">${row.icon}</span>
      </th>
      ${Array.from({ length: 7 }, (_, index) => `
        <td class="score-cell">
          <input class="score-input" type="number" step="1" aria-label="Player ${index + 1} ${row.label.toLowerCase()} points" data-player="${index}" data-field="${row.field}">
        </td>
      `).join("")}
    </tr>
  `).join("");
  const totals = Array.from({ length: 7 }, (_, index) => `
    <td class="score-total-cell"><output data-player-total="${index}" aria-label="Player ${index + 1} total points"></output></td>
  `).join("");

  table.innerHTML = `
    <thead>
      <tr>
        <th scope="col" class="figure-cell" aria-label="Person">
          <svg class="person-outline" viewBox="0 0 48 64" role="img" aria-label="Person outline">
            <circle cx="24" cy="11" r="6" fill="none" stroke="#4a4238" stroke-width="2.5"/>
            <path d="M24 18v21m0-14-11 9m11-9 11 9m-11 5-9 15m9-15 9 15" fill="none" stroke="#4a4238" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"/>
          </svg>
        </th>
        ${playerColumns}
      </tr>
    </thead>
    <tbody>
      ${categoryRows}
      <tr class="total-row">
        <th scope="row" class="total-cell" aria-label="Total points"><span class="category-icon" aria-hidden="true">Σ</span></th>
        ${totals}
      </tr>
    </tbody>
  `;
}

function calculateTotal(player) {
  return pointFields.reduce((total, field) => total + Number(player[field] || 0), 0);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]);
}

function renderScores(elementId, scores) {
  const list = document.getElementById(elementId);

  list.innerHTML = scores.map((player, index) => `
    <li class="score-row">
      <span class="rank">${String(index + 1).padStart(2, "0")}</span>
      <span class="player-name">${escapeHTML(player.name)}<span class="player-wonder">${escapeHTML(player.wonder)}</span></span>
      <span class="score">${player.total}<span class="score-unit">pts</span></span>
    </li>
  `).join("");
}

function renderLeaderboards() {
  const allPlayers = games.flatMap((game) => game.players);
  const rankedPlayers = [...allPlayers].sort((a, b) => b.total - a.total);
  renderScores("high-scores", rankedPlayers.slice(0, 5));
  renderScores("low-scores", rankedPlayers.slice(-5).reverse());
}

function renderGameHistory() {
  const history = document.getElementById("game-history");

  history.innerHTML = games.map((game, index) => {
    const title = game.date || `Game ${index + 1}`;
    const playerNames = game.players.map((player) => escapeHTML(player.name)).join(", ");
    const playerCount = game.players.length;
    return `
      <li class="game-history-item">
        <div class="game-history-details">
          <p class="game-history-title">${escapeHTML(title)}</p>
          <p class="game-history-players">${playerCount} ${playerCount === 1 ? "player" : "players"}${playerNames ? ` · ${playerNames}` : ""}</p>
        </div>
        <button type="button" data-edit-game="${escapeHTML(game.id)}">Edit</button>
      </li>
    `;
  }).join("") || '<li class="game-history-item">No saved games yet.</li>';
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
      <span>${escapeHTML(category.name)}</span>
      <span class="legend-value">${category.value}%</span>
    </li>
  `).join("");
}

function updateTotals() {
  for (let index = 0; index < 7; index += 1) {
    const inputs = scoreRows.map((row) => document.querySelector(
      `[data-player="${index}"][data-field="${row.field}"]`
    ));
    const output = document.querySelector(`[data-player-total="${index}"]`);
    const hasScores = inputs.some((input) => input.value !== "");
    output.textContent = hasScores
      ? String(inputs.reduce((total, input) => total + Number(input.value || 0), 0))
      : "";
  }
}

function setFormMode(isEditing) {
  document.getElementById("entry-mode-label").textContent = isEditing ? "EDIT GAME" : "ADD A GAME";
  document.getElementById("save-game-label").textContent = isEditing ? "Update game" : "Save game";
  document.getElementById("cancel-edit").hidden = !isEditing;
}

function resetScoreForm() {
  const form = document.getElementById("score-form");
  form.reset();
  editingGameId = null;
  setFormMode(false);
  updateTotals();
}

function editGame(gameId) {
  const game = games.find((item) => item.id === gameId);
  if (!game) {
    throw new Error("That game could not be found.");
  }

  resetScoreForm();
  editingGameId = game.id;
  document.querySelector("[data-game-date]").value = game.date;
  game.players.forEach((player, index) => {
    document.querySelector(`[data-player-name="${index}"]`).value = player.name;
    for (const field of pointFields) {
      document.querySelector(`[data-player="${index}"][data-field="${field}"]`).value = player[field];
    }
  });
  setFormMode(true);
  updateTotals();
  document.getElementById("score-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function saveGames(nextGames) {
  const response = await fetch("/api/scores", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ games: nextGames, categories }),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || `Server error (${response.status})`);
  }
}

function addScoreFormListener() {
  const form = document.getElementById("score-form");
  const history = document.getElementById("game-history");

  form.addEventListener("input", updateTotals);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!scoresLoaded) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = "Scores are not loaded yet. Start the server and reload the page.";
      return;
    }

    const players = [];
    const gameDate = document.querySelector("[data-game-date]").value.trim();

    for (let index = 0; index < 7; index += 1) {
      const name = document.querySelector(`[data-player-name="${index}"]`).value.trim();
      const previousPlayer = editingGameId
        ? games.find((game) => game.id === editingGameId)?.players[index]
        : null;
      const player = {
        name,
        wonder: previousPlayer?.name === name ? previousPlayer.wonder : "",
      };
      const hasScores = scoreRows.some((row) => (
        document.querySelector(`[data-player="${index}"][data-field="${row.field}"]`).value !== ""
      ));

      for (const field of pointFields) {
        const input = document.querySelector(`[data-player="${index}"][data-field="${field}"]`);
        player[field] = Number(input.value || 0);
      }
      player.total = calculateTotal(player);

      if (name || hasScores) {
        if (!name) {
          const errorMessage = document.getElementById("score-error");
          errorMessage.hidden = false;
          errorMessage.textContent = `Add a player name for score column ${index + 1}.`;
          return;
        }
        players.push(player);
      }
    }

    if (players.length === 0) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = "Enter at least one player and score before saving.";
      return;
    }

    const game = {
      id: editingGameId || crypto.randomUUID(),
      date: gameDate,
      players,
    };
    const nextGames = editingGameId
      ? games.map((existing) => existing.id === editingGameId ? game : existing)
      : [...games, game];

    try {
      await saveGames(nextGames);
      games = nextGames;
      renderLeaderboards();
      renderGameHistory();
      resetScoreForm();
      document.getElementById("score-error").hidden = true;
    } catch (error) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = `Game could not be saved. ${error.message}`;
    }
  });

  document.getElementById("cancel-edit").addEventListener("click", resetScoreForm);
  history.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-game]");
    if (!button) return;

    try {
      editGame(button.dataset.editGame);
      document.getElementById("score-error").hidden = true;
    } catch (error) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = error.message;
    }
  });
}

async function loadScores() {
  renderScorecard();
  addScoreFormListener();
  updateTotals();

  const response = await fetch("./scores.json", { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Could not load scores.json (${response.status})`);
  }

  const data = await response.json();

  if (!Array.isArray(data.games) || !Array.isArray(data.categories)) {
    throw new Error("scores.json must include games and categories arrays");
  }

  categories = data.categories;
  games = data.games.map((game) => ({
    ...game,
    players: game.players.map((player) => ({
      ...player,
      total: calculateTotal(player),
    })),
  }));
  scoresLoaded = true;
  renderLeaderboards();
  renderGameHistory();
  renderChart(data.categories);
}

loadScores().catch((error) => {
  const errorMessage = document.getElementById("score-error");
  errorMessage.hidden = false;
  errorMessage.textContent = `Scores could not be loaded. ${error.message}`;
});

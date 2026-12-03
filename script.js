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
  { field: "civilPoints", label: "Civilian", icon: "▲", style: "civil" },
  { field: "commercePoints", label: "Commerce", icon: "○", style: "commerce" },
  { field: "scientificPoints", label: "Science", icon: "▮", style: "science" },
  { field: "guildPoints", label: "Guilds", icon: "★", style: "guild" },
];
const maxPlayers = 5;
const defaultPlayerNames = ["Mom", "ERA", "EPA", "Maya", "Dad"];
const winPlayers = [
  { name: "EPA", color: "#4f6b3f" },
  { name: "Dad", color: "#c84d4d" },
  { name: "Mom", color: "#23395b" },
  { name: "Maya", color: "#82c1e9" },
  { name: "ERA", color: "#e5bd45" },
];
const otherWinPlayer = { name: "Other", color: "#b8b8b0" };
let games = [];
let categories = [];
let editingGameId = null;
let scoresLoaded = false;
let selectionAnchor = null;
let selectionFocus = null;
let selectingCells = false;

function getCellPosition(input) {
  return {
    row: scoreRows.findIndex((row) => row.field === input.dataset.field),
    column: Number(input.dataset.player),
  };
}

function setCellSelection(table, anchor, focus) {
  selectionAnchor = anchor;
  selectionFocus = focus;

  const top = Math.min(anchor.row, focus.row);
  const bottom = Math.max(anchor.row, focus.row);
  const left = Math.min(anchor.column, focus.column);
  const right = Math.max(anchor.column, focus.column);

  table.querySelectorAll(".score-input").forEach((input) => {
    const position = getCellPosition(input);
    input.classList.toggle(
      "range-selected",
      position.row >= top &&
        position.row <= bottom &&
        position.column >= left &&
        position.column <= right
    );
  });
}

function copyCellSelection(event, table, clearCells) {
  if (!selectionAnchor || !selectionFocus || !event.clipboardData) {
    return false;
  }

  const top = Math.min(selectionAnchor.row, selectionFocus.row);
  const bottom = Math.max(selectionAnchor.row, selectionFocus.row);
  const left = Math.min(selectionAnchor.column, selectionFocus.column);
  const right = Math.max(selectionAnchor.column, selectionFocus.column);
  if (top === bottom && left === right) {
    return false;
  }

  const values = [];
  for (let row = top; row <= bottom; row += 1) {
    const rowValues = [];
    for (let column = left; column <= right; column += 1) {
      const input = table.querySelector(
        `.score-input[data-player="${column}"][data-field="${scoreRows[row].field}"]`
      );
      rowValues.push(input.value);
      if (clearCells) input.value = "";
    }
    values.push(rowValues.join("\t"));
  }

  event.clipboardData.setData("text/plain", values.join("\n"));
  event.preventDefault();
  if (clearCells) updateTotals();
  return true;
}

function renderScorecard() {
  const table = document.getElementById("scorecard");
  const playerColumns = Array.from({ length: maxPlayers }, (_, index) => `
    <th scope="col">
      <input class="player-name-input" type="text" maxlength="40" aria-label="Player ${index + 1} name" data-player-name="${index}">
    </th>
  `).join("");
  const categoryRows = scoreRows.map((row) => `
    <tr>
      <th scope="row" class="category-cell category-${row.style}" aria-label="${row.label} points">
        <span class="category-icon" aria-hidden="true">${row.icon}</span>
      </th>
      ${Array.from({ length: maxPlayers }, (_, index) => `
        <td class="score-cell">
          <input class="score-input" type="number" step="1" aria-label="Player ${index + 1} ${row.label.toLowerCase()} points" data-player="${index}" data-field="${row.field}">
        </td>
      `).join("")}
    </tr>
  `).join("");
  const totals = Array.from({ length: maxPlayers }, (_, index) => `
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

  table.addEventListener("keydown", (event) => {
    const input = event.target.closest(".score-input");
    if (!input) {
      return;
    }

    const directions = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) {
      return;
    }

    const current = getCellPosition(input);
    if (event.shiftKey) {
      event.preventDefault();
      const anchor = selectionAnchor || current;
      const focus = selectionFocus || current;
      const next = {
        row: focus.row + direction[0],
        column: focus.column + direction[1],
      };
      if (next.row < 0 || next.row >= scoreRows.length || next.column < 0 || next.column >= maxPlayers) {
        return;
      }

      setCellSelection(table, anchor, next);
      table.querySelector(
        `.score-input[data-player="${next.column}"][data-field="${scoreRows[next.row].field}"]`
      ).focus();
      return;
    }

    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
      return;
    }

    event.preventDefault();
    const nextRow = current.row + direction[0];
    if (nextRow < 0 || nextRow >= scoreRows.length) {
      return;
    }

    const next = { row: nextRow, column: current.column };
    setCellSelection(table, next, next);
    table.querySelector(
      `.score-input[data-player="${next.column}"][data-field="${scoreRows[next.row].field}"]`
    ).focus();
  });

  table.addEventListener("pointerdown", (event) => {
    const input = event.target.closest(".score-input");
    if (!input) return;

    const position = getCellPosition(input);
    const anchor = event.shiftKey && selectionAnchor ? selectionAnchor : position;
    selectingCells = true;
    setCellSelection(table, anchor, position);
  });

  table.addEventListener("pointerover", (event) => {
    if (!selectingCells) return;
    const input = event.target.closest(".score-input");
    if (!input) return;

    setCellSelection(table, selectionAnchor, getCellPosition(input));
  });

  window.addEventListener("pointerup", () => {
    selectingCells = false;
  });

  table.addEventListener("copy", (event) => {
    copyCellSelection(event, table, false);
  });

  table.addEventListener("cut", (event) => {
    copyCellSelection(event, table, true);
  });

  table.addEventListener("paste", (event) => {
    const target = event.target.closest(".score-input");
    const text = event.clipboardData?.getData("text/plain");
    if (!target || !text || !/[\t\r\n]/.test(text)) {
      return;
    }

    event.preventDefault();
    const startRow = scoreRows.findIndex((row) => row.field === target.dataset.field);
    const startColumn = Number(target.dataset.player);
    const rows = text.replace(/(?:\r?\n)+$/, "").split(/\r?\n/).map((row) => row.split("\t"));
    const values = [];

    for (let rowOffset = 0; rowOffset < rows.length; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < rows[rowOffset].length; columnOffset += 1) {
        const rowIndex = startRow + rowOffset;
        const columnIndex = startColumn + columnOffset;
        if (rowIndex >= scoreRows.length || columnIndex >= maxPlayers) {
          continue;
        }

        const value = rows[rowOffset][columnOffset].trim();
        if (value !== "" && !Number.isFinite(Number(value))) {
          const errorMessage = document.getElementById("score-error");
          errorMessage.hidden = false;
          errorMessage.textContent = "Paste only numeric scores into the score sheet.";
          return;
        }

        values.push({
          input: table.querySelector(
            `.score-input[data-player="${columnIndex}"][data-field="${scoreRows[rowIndex].field}"]`
          ),
          value,
        });
      }
    }

    values.forEach(({ input, value }) => {
      input.value = value;
    });
    updateTotals();
    document.getElementById("score-error").hidden = true;
  });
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
        <div class="game-history-actions">
          <button type="button" data-edit-game="${escapeHTML(game.id)}">Edit</button>
          <button class="delete-game-button" type="button" data-delete-game="${escapeHTML(game.id)}">Delete</button>
        </div>
      </li>
    `;
  }).join("") || '<li class="game-history-item">No saved games yet.</li>';
}

function renderChart(categories) {
  const chart = document.getElementById("score-chart");
  const legend = document.getElementById("chart-legend");
  const chartNote = document.getElementById("chart-note");
  const totals = categories.map((category) => ({
    ...category,
    total: games.reduce(
      (gameTotal, game) => gameTotal + game.players.reduce(
        (playerTotal, player) => playerTotal + Number(player[category.field] || 0),
        0
      ),
      0
    ),
  }));
  const positiveTotal = totals.reduce((sum, category) => sum + Math.max(category.total, 0), 0);
  let start = 0;

  const slices = totals
    .filter((category) => category.total > 0)
    .map((category) => {
      const end = start + category.total / positiveTotal * 100;
      const slice = `${category.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
      start = end;
      return slice;
    });

  chart.style.background = slices.length
    ? `conic-gradient(${slices.join(", ")})`
    : "conic-gradient(#e9e7df 0% 100%)";
  chart.setAttribute(
    "aria-label",
    positiveTotal
      ? `Pie chart of positive net score points: ${totals.map(({ name, total }) => `${name} ${total} points`).join(", ")}`
      : "No positive score points in saved games yet"
  );

  chartNote.textContent = `${games.length} SAVED GAME${games.length === 1 ? "" : "S"} · NEGATIVE NETS EXCLUDED FROM PIE`;
  legend.innerHTML = totals.map((category) => {
    const share = positiveTotal && category.total > 0
      ? `${Math.round(category.total / positiveTotal * 100)}% · `
      : "";
    return `
    <li class="legend-item">
      <span class="legend-swatch" style="background-color: ${category.color}"></span>
      <span>${escapeHTML(category.name)}</span>
      <span class="legend-value">${share}${category.total} pts</span>
    </li>
  `;
  }).join("");
}

function renderPlayerPointsCharts() {
  const chartContainer = document.getElementById("player-pie-charts");
  const playerNames = ["Mom", "ERA", "EPA", "Maya", "Dad"];
  const playerTotals = playerNames.map((playerName) => {
    const canonicalName = getCanonicalPlayerName(playerName);
    const totals = categories.map((category) => ({
      ...category,
      total: games.reduce(
        (gameTotal, game) => gameTotal + game.players.reduce(
          (playerTotal, player) => getCanonicalPlayerName(player.name) === canonicalName
            ? playerTotal + Number(player[category.field] || 0)
            : playerTotal,
          0
        ),
        0
      ),
    }));
    return {
      name: canonicalName,
      totalPoints: totals.reduce((sum, category) => sum + category.total, 0),
      totals,
    };
  }).sort((a, b) => {
    return b.totalPoints - a.totalPoints;
  });

  chartContainer.innerHTML = playerTotals.map(({ name, totalPoints, totals }) => {
    const orderedTotals = [...totals].sort((a, b) => b.total - a.total);
    const positiveTotal = orderedTotals.reduce((sum, category) => sum + Math.max(category.total, 0), 0);
    let start = 0;
    const slices = orderedTotals
      .filter((category) => category.total > 0)
      .map((category) => {
        const end = start + category.total / positiveTotal * 100;
        const slice = `${category.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
        start = end;
        return slice;
      });
    const chartLabel = `${name} points by category: ${orderedTotals.map(
      ({ name: categoryName, total }) => `${categoryName} ${Number(total.toFixed(1))} points`
    ).join(", ")}`;

    return `
      <article class="player-pie-card">
        <h3 class="player-pie-heading">
          <span>${escapeHTML(name)}</span>
          <span class="player-pie-total">${Number(totalPoints.toFixed(1))} total pts</span>
        </h3>
        <div class="player-pie-content">
          <div
            class="pie-chart player-pie-chart"
            style="background: ${slices.length ? `conic-gradient(${slices.join(", ")})` : "#e9e7df"}"
            role="img"
            aria-label="${escapeHTML(chartLabel)}"
          ></div>
          <ul class="chart-legend player-pie-legend">
            ${orderedTotals.map((category) => `
              <li class="legend-item">
                <span class="legend-swatch" style="background-color: ${category.color}"></span>
                <span>${escapeHTML(category.name)}</span>
                <span class="legend-value">${Number(category.total.toFixed(1))} pts</span>
              </li>
            `).join("")}
          </ul>
        </div>
      </article>
    `;
  }).join("");
}

function getGameWinners(game) {
  if (game.players.length === 0) return [];

  const highScore = Math.max(...game.players.map((player) => player.total));
  const winners = game.players.filter((player) => player.total === highScore);

  return winners.map((winner) => {
    const name = getCanonicalPlayerName(winner.name);
    const knownPlayer = winPlayers.find((player) => player.name === name);
    return { name: knownPlayer?.name || otherWinPlayer.name, wins: 1 };
  });
}

function getCanonicalPlayerName(playerName) {
  const name = String(playerName || "").trim();
  return winPlayers.find((player) => player.name.toLowerCase() === name.toLowerCase())?.name || name;
}

function getGameYear(dateValue) {
  const date = String(dateValue || "").trim();
  const isoYear = date.match(/^(\d{4})-\d{1,2}-\d{1,2}/)?.[1];
  const monthYear = date.match(
    /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+(\d{2}|\d{4})\b/i
  )?.[1];
  const numericYear = date.match(/^\d{1,2}[/-]\d{1,2}[/-](\d{2}|\d{4})\b/)?.[1];
  const yearText = isoYear || monthYear || numericYear;
  if (!yearText) return null;

  const year = Number(yearText);
  if (yearText.length === 4) return year;
  return year < 50 ? year + 2000 : year + 1900;
}

function getGameMonth(dateValue) {
  const date = String(dateValue || "").trim();
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthText = date.match(
    /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}\b/i
  )?.[1];
  if (monthText) {
    return monthNames.find((month) => month.toLowerCase().startsWith(monthText.toLowerCase().slice(0, 3)));
  }

  const numericMonth = date.match(/^(\d{1,2})[/-]\d{1,2}[/-]/)?.[1];
  return numericMonth ? monthNames[Number(numericMonth) - 1] || null : null;
}

function getGameResult(game) {
  if (game.players.length === 0) return null;

  const highScore = Math.max(...game.players.map((player) => player.total));
  const winners = game.players.filter((player) => player.total === highScore);
  const nextHighest = game.players
    .filter((player) => player.total < highScore)
    .reduce((highest, player) => Math.max(highest, player.total), -Infinity);

  return {
    highScore,
    winners,
    margin: game.players.length > 1
      ? winners.length > 1
        ? 0
        : highScore - (nextHighest === -Infinity ? highScore : nextHighest)
      : null,
  };
}

function renderWinsChart() {
  const chart = document.getElementById("wins-chart");
  const legend = document.getElementById("wins-legend");
  const wins = new Map(winPlayers.map((player) => [player.name, 0]));
  let otherWins = 0;

  games.forEach((game) => {
    getGameWinners(game).forEach(({ name, wins: winCount }) => {
      if (name === otherWinPlayer.name) {
        otherWins += winCount;
      } else {
        wins.set(name, wins.get(name) + winCount);
      }
    });
  });

  const results = winPlayers.map((player) => ({
    ...player,
    wins: wins.get(player.name),
  }));
  if (otherWins > 0) {
    results.push({ name: "Other", color: "#b8b8b0", wins: otherWins });
  }

  const totalWins = results.reduce((sum, player) => sum + player.wins, 0);
  let start = 0;
  const slices = results
    .filter((player) => player.wins > 0)
    .map((player) => {
      const end = start + player.wins / totalWins * 100;
      const slice = `${player.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
      start = end;
      return slice;
    });

  chart.style.background = slices.length
    ? `conic-gradient(${slices.join(", ")})`
    : "conic-gradient(#e9e7df 0% 100%)";
  chart.setAttribute(
    "aria-label",
    totalWins
      ? `Pie chart of wins: ${results.map(({ name, wins }) => `${name} ${wins} wins`).join(", ")}`
      : "No wins recorded yet"
  );
  document.getElementById("wins-chart-note").textContent =
    `${games.length} SAVED GAME${games.length === 1 ? "" : "S"} · TIED PLAYERS EACH GET A FULL WIN`;
  legend.innerHTML = results.map((player) => {
    const share = totalWins ? `${Math.round(player.wins / totalWins * 100)}% · ` : "";
    return `
      <li class="legend-item">
        <span class="legend-swatch" style="background-color: ${player.color}"></span>
        <span>${escapeHTML(player.name)}</span>
        <span class="legend-value">${share}${player.wins} ${player.wins === 1 ? "win" : "wins"}</span>
      </li>
    `;
  }).join("");
}

function renderWinsTrendChart() {
  const chart = document.getElementById("wins-trend-chart");
  const legend = document.getElementById("wins-trend-legend");
  const datedGames = games
    .map((game) => ({ game, year: getGameYear(game.date) }))
    .filter(({ year }) => year !== null);
  const allYears = datedGames.map(({ year }) => year);

  if (allYears.length === 0) {
    chart.setAttribute("aria-label", "No dated games available for the wins timeline");
    chart.innerHTML = '<text class="line-empty" x="50%" y="50%" text-anchor="middle">No dated games yet</text>';
    legend.innerHTML = winPlayers.map((player) => `
      <li class="legend-item"><span class="legend-swatch" style="background-color: ${player.color}"></span><span>${player.name}</span><span class="legend-value">0 wins</span></li>
    `).join("");
    document.getElementById("wins-trend-note").textContent = "ADD GAME DATES TO SEE YEARLY WINS";
    return;
  }

  const firstYear = Math.min(...allYears);
  const lastYear = Math.max(...allYears);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  const yearlyWins = new Map(years.map((year) => [year, new Map()]));

  datedGames.forEach(({ game, year }) => {
    getGameWinners(game).forEach(({ name, wins }) => {
      const yearWins = yearlyWins.get(year);
      yearWins.set(name, (yearWins.get(name) || 0) + wins);
    });
  });

  const hasOtherWins = [...yearlyWins.values()].some((yearWins) => yearWins.has(otherWinPlayer.name));
  const players = hasOtherWins ? [...winPlayers, otherWinPlayer] : winPlayers;
  const series = players.map((player) => {
    let total = 0;
    return {
      ...player,
      values: years.map((year) => {
        total += yearlyWins.get(year).get(player.name) || 0;
        return total;
      }),
    };
  });
  const maxWins = Math.max(1, Math.ceil(Math.max(...series.flatMap((player) => player.values))));
  const width = 680;
  const height = 300;
  const left = 58;
  const right = 18;
  const top = 18;
  const bottom = 48;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (index) => years.length === 1
    ? left + plotWidth / 2
    : left + index / (years.length - 1) * plotWidth;
  const y = (value) => top + plotHeight - value / maxWins * plotHeight;
  const tickStep = Math.max(1, Math.ceil(maxWins / 4));
  const ticks = Array.from(
    { length: Math.floor(maxWins / tickStep) + 1 },
    (_, index) => index * tickStep
  );
  if (ticks[ticks.length - 1] !== maxWins) ticks.push(maxWins);
  const gridLines = ticks.map((tick) => `
    <line class="line-grid" x1="${left}" y1="${y(tick)}" x2="${width - right}" y2="${y(tick)}"></line>
    <text class="line-axis-label" x="${left - 10}" y="${y(tick) + 4}" text-anchor="end">${tick}</text>
  `).join("");
  const yearLabels = years.map((year, index) => `
    <text class="line-axis-label" x="${x(index)}" y="${height - 18}" text-anchor="middle">${year}</text>
  `).join("");
  const drawSeries = [
    ...series.filter((player) => player.name !== "Dad"),
    ...series.filter((player) => player.name === "Dad"),
  ];
  const lines = drawSeries.map((player) => {
    const points = player.values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
    const line = player.values.some((value) => value > 0)
      ? `<polyline class="win-trend-line" points="${points}" stroke="${player.color}"></polyline>`
      : "";
    const markers = player.values.map((value, index) => value > 0
      ? `<circle class="win-trend-point" cx="${x(index)}" cy="${y(value)}" r="4" fill="${player.color}"></circle>`
      : ""
    ).join("");
    return `${line}${markers}`;
  }).join("");

  chart.setAttribute("aria-label", `Cumulative wins from ${firstYear} to ${lastYear}; each tied player receives one full win.`);
  chart.innerHTML = `
    <title>Cumulative player wins by year</title>
    <desc>Total wins for each player accumulated over time; tied players each receive one full win.</desc>
    ${gridLines}
    <line class="line-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height - bottom}"></line>
    <line class="line-axis" x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}"></line>
    ${yearLabels}
    ${lines}
    <text class="line-axis-title" x="16" y="${top + plotHeight / 2}" text-anchor="middle" transform="rotate(-90 16 ${top + plotHeight / 2})">Total wins</text>
    <text class="line-axis-title" x="${left + plotWidth / 2}" y="${height - 2}" text-anchor="middle">Year</text>
  `;
  legend.innerHTML = series.map((player) => {
    const total = player.values.reduce((sum, value) => sum + value, 0);
    return `
      <li class="legend-item">
        <span class="legend-swatch" style="background-color: ${player.color}"></span>
        <span>${escapeHTML(player.name)}</span>
        <span class="legend-value">${total} wins</span>
      </li>
    `;
  }).join("");
  document.getElementById("wins-trend-note").textContent =
    `${firstYear}${firstYear === lastYear ? "" : `–${lastYear}`} · CUMULATIVE WINS`;
}

function renderOutliers() {
  const gameResults = games
    .map((game, index) => ({ game, index, result: getGameResult(game) }))
    .filter(({ result }) => result);
  const tiedGames = gameResults.filter(({ result }) => result.winners.length > 1).length;
  const averageHigh = gameResults.length
    ? gameResults.reduce((sum, { result }) => sum + result.highScore, 0) / gameResults.length
    : null;
  const lowestGame = [...gameResults].sort((a, b) => a.result.highScore - b.result.highScore)[0];
  const score67Count = games.flatMap((game) => game.players).filter((player) => player.total === 67).length;
  const monthCounts = new Map();

  games.forEach((game) => {
    const month = getGameMonth(game.date);
    if (month) monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
  });

  const mostPlayedCount = Math.max(0, ...monthCounts.values());
  const mostPlayedMonths = [...monthCounts]
    .filter(([, count]) => count === mostPlayedCount && count > 0)
    .map(([month]) => month);
  const finishes = gameResults.filter(({ result }) => result.margin !== null);
  const biggestBlowout = [...finishes].sort((a, b) => b.result.margin - a.result.margin)[0];
  const gameLabel = ({ game, index }) => game.date || `Game ${index + 1}`;
  const displayScore = (score) => `${Number(score.toFixed(1))} pts`;
  const statCards = [
    ["Tied games", String(tiedGames), `of ${gameResults.length} recorded games`],
    ["Average game high", averageHigh === null ? "—" : displayScore(averageHigh), "Average of each game's top score"],
    ["Lowest game high", lowestGame ? displayScore(lowestGame.result.highScore) : "—", lowestGame ? gameLabel(lowestGame) : "No games recorded"],
    ["Most-played month", mostPlayedMonths.length ? mostPlayedMonths.join(" / ") : "—", mostPlayedCount ? `${mostPlayedCount} games played` : "No dated games"],
    ["67-point scores", score67Count === 2 ? "Twice" : `${score67Count} times`, "Player totals of exactly 67"],
    ["Biggest margin", biggestBlowout ? displayScore(biggestBlowout.result.margin) : "—", biggestBlowout ? gameLabel(biggestBlowout) : "Need at least two players"],
  ];

  document.getElementById("outlier-stats").innerHTML = statCards.map(([label, value, detail]) => `
    <article class="outlier-card">
      <p class="outlier-label">${escapeHTML(label)}</p>
      <p class="outlier-value">${escapeHTML(value)}</p>
      <p class="outlier-detail">${escapeHTML(detail)}</p>
    </article>
  `).join("");

  const profiles = new Map();
  games.forEach((game) => {
    const result = getGameResult(game);
    game.players.forEach((player) => {
      const name = getCanonicalPlayerName(player.name);
      if (!profiles.has(name)) {
        profiles.set(name, {
          name,
          totals: Object.fromEntries(categories.map((category) => [category.field, 0])),
          winningTotals: Object.fromEntries(categories.map((category) => [category.field, 0])),
        });
      }

      const profile = profiles.get(name);
      const winCount = result?.winners.includes(player) ? 1 : 0;
      categories.forEach((category) => {
        const points = Number(player[category.field] || 0);
        profile.totals[category.field] += points;
        profile.winningTotals[category.field] += points * winCount;
      });
    });
  });

  const topCategory = (totals, includePoints = false) => {
    const entries = categories.map((category) => [category, totals[category.field]]);
    if (!entries.length || entries.every(([, total]) => total === 0)) return "—";
    entries.sort((a, b) => b[1] - a[1]);
    const [category, total] = entries[0];
    return includePoints
      ? `${category.name} (${Number(total.toFixed(1))} pts)`
      : category.name;
  };
  const playerPatterns = [...profiles.values()]
    .sort((a, b) => {
      const aIndex = winPlayers.findIndex((player) => player.name === a.name);
      const bIndex = winPlayers.findIndex((player) => player.name === b.name);
      if (aIndex === -1 && bIndex === -1) return a.name.localeCompare(b.name);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  document.getElementById("player-patterns").innerHTML = playerPatterns.map((player) => `
    <tr>
      <th scope="row">${escapeHTML(player.name)}</th>
      <td>${escapeHTML(topCategory(player.totals, true))}</td>
      <td>${escapeHTML(topCategory(player.winningTotals))}</td>
    </tr>
  `).join("") || '<tr><td colspan="3">No player scores recorded yet.</td></tr>';
}

function updateTotals() {
  for (let index = 0; index < maxPlayers; index += 1) {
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

function resetScoreForm(useDefaultNames = true) {
  const form = document.getElementById("score-form");
  form.reset();
  editingGameId = null;
  setFormMode(false);
  if (useDefaultNames) {
    defaultPlayerNames.forEach((name, index) => {
      document.querySelector(`[data-player-name="${index}"]`).value = name;
    });
  }
  updateTotals();
}

function editGame(gameId) {
  const game = games.find((item) => item.id === gameId);
  if (!game) {
    throw new Error("That game could not be found.");
  }

  resetScoreForm(false);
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

async function deleteGame(gameId) {
  const game = games.find((item) => item.id === gameId);
  if (!game) {
    throw new Error("That game could not be found.");
  }
  if (!window.confirm("Delete this game from scores.json? This cannot be undone.")) {
    return;
  }

  const nextGames = games.filter((item) => item.id !== gameId);
  await saveGames(nextGames);
  games = nextGames;
  if (editingGameId === gameId) {
    resetScoreForm();
  }
  renderLeaderboards();
  renderGameHistory();
  renderChart(categories);
  renderWinsChart();
  renderWinsTrendChart();
  renderOutliers();
  renderPlayerPointsCharts();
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
    const hasAnyScores = [...document.querySelectorAll(".score-input")]
      .some((input) => input.value !== "");

    if (!hasAnyScores) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = "Enter at least one score before saving.";
      return;
    }

    for (let index = 0; index < maxPlayers; index += 1) {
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
      renderChart(categories);
      renderWinsChart();
      renderWinsTrendChart();
      renderOutliers();
      renderPlayerPointsCharts();
      resetScoreForm();
      document.getElementById("score-error").hidden = true;
    } catch (error) {
      const errorMessage = document.getElementById("score-error");
      errorMessage.hidden = false;
      errorMessage.textContent = `Game could not be saved. ${error.message}`;
    }
  });

  document.getElementById("cancel-edit").addEventListener("click", resetScoreForm);
  history.addEventListener("click", async (event) => {
    const deleteButton = event.target.closest("[data-delete-game]");
    if (deleteButton) {
      try {
        await deleteGame(deleteButton.dataset.deleteGame);
        document.getElementById("score-error").hidden = true;
      } catch (error) {
        const errorMessage = document.getElementById("score-error");
        errorMessage.hidden = false;
        errorMessage.textContent = `Game could not be deleted. ${error.message}`;
      }
      return;
    }

    const editButton = event.target.closest("[data-edit-game]");
    if (!editButton) return;

    try {
      editGame(editButton.dataset.editGame);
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
  resetScoreForm();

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
  renderChart(categories);
  renderWinsChart();
  renderWinsTrendChart();
  renderOutliers();
  renderPlayerPointsCharts();
}

loadScores().catch((error) => {
  const errorMessage = document.getElementById("score-error");
  errorMessage.hidden = false;
  errorMessage.textContent = `Scores could not be loaded. ${error.message}`;
});

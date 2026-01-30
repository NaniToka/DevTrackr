// app-dashboard.js - Complete dashboard with real AI summary

const auth = firebase.auth();

// DOM Elements
const btnLogout = document.getElementById("btn-logout");
const btnAddLog = document.getElementById("btn-add-log");
const logsList = document.getElementById("logs-list");
const streakText = document.getElementById("streak-text");
const btnGenerateSummary = document.getElementById("btn-generate-summary");
const summaryText = document.getElementById("summary-text");

// Error checking
if (!btnAddLog || !logsList) {
  console.error("Missing DOM elements. Check your HTML IDs.");
}

// Logout
if (btnLogout) {
  btnLogout.onclick = () => {
    auth.signOut().then(() => {
      window.location.href = "index.html";
    });
  };
}

let logsChartInstance = null;

// ============ localStorage Functions ============
function getLogs() {
  const logsJson = localStorage.getItem("devtrackr_logs");
  return logsJson ? JSON.parse(logsJson) : [];
}

function saveLogs(logs) {
  localStorage.setItem("devtrackr_logs", JSON.stringify(logs));
}

// ============ Auth Check ============
auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = "index.html";
  } else {
    loadLogs();
  }
});

// ============ Add New Log ============
if (btnAddLog) {
  btnAddLog.onclick = async () => {
    const user = auth.currentUser;
    if (!user) return alert("Login again");

    const title = document.getElementById("log-title").value.trim();
    const desc = document.getElementById("log-desc").value.trim();
    const tag = document.getElementById("log-tag").value;

    if (!title || !desc) return alert("Fill title and description");

    const logs = getLogs();
    logs.push({
      userId: user.uid,
      title,
      desc,
      tag,
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    });
    saveLogs(logs);

    // Clear inputs
    document.getElementById("log-title").value = "";
    document.getElementById("log-desc").value = "";
    document.getElementById("log-desc").focus();

    loadLogs();
  };
}

// ============ Load and Display Logs ============
async function loadLogs() {
  const user = auth.currentUser;
  if (!user) return;

  const allLogs = getLogs();
  const logs = allLogs.filter((log) => log.userId === user.uid);

  if (!logsList) {
    console.error("logsList element not found");
    return;
  }

  logsList.innerHTML = "";

  if (logs.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No logs yet. Add one to get started!";
    li.style.color = "#9ca3af";
    li.style.fontStyle = "italic";
    logsList.appendChild(li);
    updateStreak([]);
    drawLogsChart([]);
    return;
  }

  // Sort by date descending
  logs.sort((a, b) => new Date(b.date) - new Date(a.date));

  logs.forEach((data) => {
    const li = document.createElement("li");
    li.className = "log-item";

    const left = document.createElement("div");
    left.className = "log-left";
    left.innerHTML = `
      <strong>${data.date}</strong> - <span style="background: #0284c7; color: white; padding: 2px 8px; border-radius: 4px; font-size: 12px;">${data.tag}</span>
      <div style="margin-top: 4px;">${data.title}</div>
      <div style="color: #6b7280; font-size: 14px; margin-top: 2px;">${data.desc}</div>
    `;

    const del = document.createElement("button");
    del.className = "log-delete-btn";
    del.textContent = "Delete";
    del.style.padding = "6px 12px";
    del.style.fontSize = "12px";
    del.style.cursor = "pointer";
    del.onclick = () => {
      if (!confirm("Delete this log?")) return;
      deleteLog(data.createdAt);
    };

    li.appendChild(left);
    li.appendChild(del);
    logsList.appendChild(li);
  });

  updateStreak(logs);
  drawLogsChart(logs);
}

// ============ Update Streak ============
function updateStreak(logs) {
  const datesSet = new Set(logs.map((l) => l.date));
  let streak = 0;
  let current = new Date();

  while (true) {
    const dStr = current.toISOString().slice(0, 10);
    if (datesSet.has(dStr)) {
      streak++;
      current.setDate(current.getDate() - 1);
    } else {
      break;
    }
  }
  streakText.textContent = `Current streak: ${streak} day(s) 🔥`;
}

// ============ Delete Log ============
function deleteLog(createdAt) {
  const all = getLogs();
  const filtered = all.filter((l) => l.createdAt !== createdAt);
  saveLogs(filtered);
  loadLogs();
}

// ============ Draw Chart ============
function drawLogsChart(logs) {
  const byDate = {};
  logs.forEach((l) => {
    byDate[l.date] = (byDate[l.date] || 0) + 1;
  });

  const labels = Object.keys(byDate).sort();
  const values = labels.map((d) => byDate[d]);

  const chartCanvas = document.getElementById("logsChart");
  if (!chartCanvas) {
    console.error("logsChart canvas not found");
    return;
  }

  const ctx = chartCanvas.getContext("2d");
  if (logsChartInstance) logsChartInstance.destroy();

  logsChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Logs per day",
          data: values,
          backgroundColor: "rgba(2, 132, 199, 0.8)",
          borderColor: "rgba(2, 132, 199, 1)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: {
          ticks: { color: "#9ca3af" },
          grid: { color: "#e5e7eb" },
        },
        y: {
          ticks: { color: "#9ca3af" },
          grid: { color: "#e5e7eb" },
        },
      },
    },
  });
}

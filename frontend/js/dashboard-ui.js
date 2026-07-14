const API_BASE = window.location.port === "5000" ? "" : "http://localhost:5000";

// State
let portals = [];
let chartInstances = {};
let socket = null;

function portalId(portal) {
  return String(portal?._id || portal?.id || "");
}

function showLoadError(message) {
  const list = document.getElementById("portalList");
  if (!list) return;
  list.innerHTML = `<p style="text-align:center;padding:20px;color:#ef4444;">${message}</p>`;
}

function updateConnectionStatus(connected) {
  const statusEl = document.getElementById("connectionStatus");
  if (!statusEl) return;

  const dot = statusEl.querySelector(".status-dot");
  const text = document.getElementById("connectionText");

  if (connected) {
    dot.classList.add("connected");
    text.textContent = "Connected";
  } else {
    dot.classList.remove("connected");
    text.textContent = "Disconnected";
  }
}

function connectSocket() {
  if (typeof io === "undefined") {
    console.error("Socket.IO client failed to load");
    updateConnectionStatus(false);
    return;
  }

  socket = io(API_BASE || undefined);

  socket.on("portals-sync", (data) => {
    if (Array.isArray(data)) {
      portals = data;
      renderPortals();
      updateSummaryCards();
      updateCharts();
    }
  });

  socket.on("portal-update", (portal) => {
    updatePortalInList(portal);
    updateSummaryCards();
    updateCharts();
  });

  socket.on("connect", () => {
    console.log("Connected to real-time monitoring server");
    updateConnectionStatus(true);
    loadPortals();
  });

  socket.on("disconnect", () => {
    console.log("Disconnected from server");
    updateConnectionStatus(false);
  });
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  loadPortals();
  setupEventListeners();
  initializeCharts();
  connectSocket();
});

// Load portals from API
async function loadPortals() {
  try {
    const response = await fetch(`${API_BASE}/api/portals`);
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("Invalid portal data received");
    }

    portals = data;
    renderPortals();
    updateSummaryCards();
    updateCharts();
  } catch (error) {
    console.error("Error loading portals:", error);
    showLoadError(
      `Could not load portals. Make sure the backend is running at http://localhost:5000 (${error.message})`
    );
    updateConnectionStatus(false);
  }
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById("addPortalBtn").addEventListener("click", addPortal);
}

// Add new portal
async function addPortal() {
  const name = prompt("Enter Portal Name:");
  if (!name) return;
  
  const url = prompt("Enter Portal URL (e.g., google.com):");
  if (!url) return;
  
  try {
    const response = await fetch(`${API_BASE}/api/portals/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url })
    });
    
    if (response.ok) {
      const portal = await response.json();
      portals.push(portal);
      renderPortals();
      updateSummaryCards();
      updateCharts();
    } else {
      alert("Failed to add portal");
    }
  } catch (error) {
    console.error("Error adding portal:", error);
    alert("Error adding portal");
  }
}

// Delete portal
async function deletePortal(id) {
  if (!confirm("Are you sure you want to delete this portal?")) return;
  
  try {
    const response = await fetch(`${API_BASE}/api/portals/${id}`, {
      method: "DELETE"
    });
    
    if (response.ok) {
      portals = portals.filter(p => portalId(p) !== String(id));
      renderPortals();
      updateSummaryCards();
      updateCharts();
    } else {
      alert("Failed to delete portal");
    }
  } catch (error) {
    console.error("Error deleting portal:", error);
    alert("Error deleting portal");
  }
}

// Render portal list
function renderPortals() {
  const list = document.getElementById("portalList");
  list.innerHTML = "";
  
  if (portals.length === 0) {
    list.innerHTML = '<p style="text-align:center;padding:20px;color:#666;">No portals added yet. Click "+ Add Portal" to start monitoring.</p>';
    return;
  }
  
  portals.forEach(portal => {
    const card = document.createElement("div");
    card.className = "portal-card";
    const id = portalId(portal);
    const alertsStatus = portal.alertsEnabled !== false ? "enabled" : "disabled";
    const alertsIcon = portal.alertsEnabled !== false ? "🔔" : "🔕";
    const status = portal.status || "CHECKING";
    const statusClass = status.toLowerCase();
    const pingText = portal.ping >= 0 ? `${portal.ping} ms` : "N/A";
    const responseText = portal.response >= 0 ? `${portal.response} ms` : "N/A";

    card.innerHTML = `
      <div class="portal-header">
        <h4>${portal.name || "Unnamed Portal"}</h4>
        <div class="header-actions">
          <button onclick="toggleAlerts('${id}', ${portal.alertsEnabled !== false})" 
                  class="alert-toggle-btn ${alertsStatus}" 
                  title="Toggle Email Alerts">
            ${alertsIcon}
          </button>
          <button onclick="deletePortal('${id}')" class="delete-btn" title="Delete Portal">×</button>
        </div>
      </div>
      <div class="portal-url">${portal.url || "No URL"}</div>
      <div class="portal-stats">
        <div class="stat">
          <span class="stat-label">Status:</span>
          <span class="stat-value status-${statusClass}">${status}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Ping:</span>
          <span class="stat-value">${pingText}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Response:</span>
          <span class="stat-value">${responseText}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Packet Loss:</span>
          <span class="stat-value">${portal.packetLoss ?? 0}%</span>
        </div>
        <div class="stat">
          <span class="stat-label">Last Checked:</span>
          <span class="stat-value">${portal.lastChecked || "Checking..."}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Email Alerts:</span>
          <span class="stat-value ${alertsStatus}">${portal.alertsEnabled !== false ? "Enabled" : "Disabled"}</span>
        </div>
      </div>
      <div class="portal-actions" style="margin-top: 15px; display: flex; justify-content: flex-end;">
        <a href="graph.html?id=${id}" class="view-details-btn">📊 View Graph & Details</a>
      </div>
    `;
    list.appendChild(card);
  });
}

// Update portal in list (real-time)
function updatePortalInList(updatedPortal) {
  const updatedId = portalId(updatedPortal);
  if (!updatedId) return;

  const index = portals.findIndex(p => portalId(p) === updatedId);
  if (index !== -1) {
    portals[index] = { ...portals[index], ...updatedPortal, _id: updatedId };
  } else {
    portals.push({ ...updatedPortal, _id: updatedId });
  }
  renderPortals();
}

// Update summary cards
function updateSummaryCards() {
  const total = portals.length;
  const online = portals.filter(p => p.status === "ONLINE").length;
  const offline = portals.filter(p => p.status === "OFFLINE").length;
  const unstable = portals.filter(p => p.status === "UNSTABLE").length;
  
  document.getElementById("total").textContent = total;
  document.getElementById("online").textContent = online;
  document.getElementById("offline").textContent = offline;
  document.getElementById("unstable").textContent = unstable;
}

// Initialize charts
function initializeCharts() {
  // Bar Chart for Live Status
  const barCtx = document.getElementById("barChart");
  if (barCtx) {
    chartInstances.bar = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [{
          label: "Response Time (ms)",
          data: [],
          backgroundColor: "rgba(54, 162, 235, 0.6)",
          borderColor: "rgba(54, 162, 235, 1)",
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true }
        },
        animation: { duration: 300 }
      }
    });
  }
  
  // Donut Chart for Network Health
  const donutCtx = document.getElementById("donutChart");
  if (donutCtx) {
    chartInstances.donut = new Chart(donutCtx, {
      type: "doughnut",
      data: {
        labels: ["Online", "Unstable", "Offline"],
        datasets: [{
          data: [0, 0, 0],
          backgroundColor: ["#0f9b0f", "#ffa500", "#ff4c4c"],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 }
      }
    });
  }
}

// Update charts with real-time data
function updateCharts() {
  // Update Bar Chart
  if (chartInstances.bar) {
    const labels = portals.map(p => p.name);
    const data = portals.map(p => p.response >= 0 ? p.response : 0);
    
    chartInstances.bar.data.labels = labels;
    chartInstances.bar.data.datasets[0].data = data;
    chartInstances.bar.update();
  }
  
  // Update Donut Chart
  if (chartInstances.donut) {
    const online = portals.filter(p => p.status === "ONLINE").length;
    const unstable = portals.filter(p => p.status === "UNSTABLE").length;
    const offline = portals.filter(p => p.status === "OFFLINE").length;
    
    chartInstances.donut.data.datasets[0].data = [online, unstable, offline];
    chartInstances.donut.update();
  }
}

// Toggle email alerts for a portal
async function toggleAlerts(id, currentStatus) {
  try {
    const response = await fetch(`${API_BASE}/api/portals/${id}/toggle-alerts`, {
      method: "PATCH"
    });
    
    if (response.ok) {
      const result = await response.json();
      // Update portal in local state
      const portal = portals.find(p => portalId(p) === String(id));
      if (portal) {
        portal.alertsEnabled = result.alertsEnabled;
        renderPortals();
      }
      
      // Show notification
      const message = result.alertsEnabled 
        ? "✅ Email alerts enabled for this portal" 
        : "🔕 Email alerts disabled for this portal";
      alert(message);
    } else {
      alert("Failed to toggle alerts");
    }
  } catch (error) {
    console.error("Error toggling alerts:", error);
    alert("Error toggling alerts");
  }
}

// Make functions available globally
window.deletePortal = deletePortal;
window.toggleAlerts = toggleAlerts;

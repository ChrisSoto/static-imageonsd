// Original password-protected dashboard behavior, initialized after React mounts.
export default function initializeDashboard(){

    (() => {
      const api = {
        login: "https://us-central1-imageonsd-af038.cloudfunctions.net/leadsLogin",
        logout: "https://us-central1-imageonsd-af038.cloudfunctions.net/leadsLogout",
        stats: "https://us-central1-imageonsd-af038.cloudfunctions.net/getLeadStats",
      };
      const sessionStorageKey = "imageOnLeadsSession";
      const state = {
        records: [],
        series: [],
        token: window.sessionStorage.getItem(sessionStorageKey) || "",
      };
      const elements = {
        auth: document.getElementById("auth-backdrop"),
        loginForm: document.getElementById("login-form"),
        loginButton: document.getElementById("login-button"),
        authError: document.getElementById("auth-error"),
        password: document.getElementById("password"),
        logout: document.getElementById("logout"),
        filters: document.getElementById("filters"),
        applyFilters: document.getElementById("apply-filters"),
        start: document.getElementById("start-date"),
        end: document.getElementById("end-date"),
        location: document.getElementById("location"),
        notice: document.getElementById("notice"),
        loading: document.getElementById("loading"),
        content: document.getElementById("dashboard-content"),
        search: document.getElementById("search"),
        rows: document.getElementById("lead-rows"),
        noResults: document.getElementById("no-results"),
        tableWrap: document.getElementById("table-wrap"),
        resultCount: document.getElementById("result-count"),
        chart: document.getElementById("chart"),
        rangeLabel: document.getElementById("range-label"),
      };

      function pacificDateString(date) {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Los_Angeles",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).formatToParts(date);
        const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
        return `${values.year}-${values.month}-${values.day}`;
      }

      function addDays(dateString, days) {
        const [year, month, day] = dateString.split("-").map(Number);
        const date = new Date(Date.UTC(year, month - 1, day + days));
        return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"),
          String(date.getUTCDate()).padStart(2, "0")].join("-");
      }

      function showLogin(message = "") {
        elements.auth.hidden = false;
        elements.logout.hidden = true;
        elements.authError.textContent = message;
        window.setTimeout(() => elements.password.focus(), 0);
      }

      function showNotice(message = "") {
        elements.notice.textContent = message;
        elements.notice.hidden = !message;
      }

      function setLoading(isLoading) {
        elements.loading.hidden = !isLoading;
        elements.applyFilters.disabled = isLoading;
      }

      function formatDateTime(isoDate) {
        return new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Los_Angeles",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }).format(new Date(isoDate));
      }

      function formatShortDate(dateString) {
        return new Intl.DateTimeFormat("en-US", {
          timeZone: "UTC", month: "short", day: "numeric",
        }).format(new Date(`${dateString}T00:00:00Z`));
      }

      function setText(id, value) {
        document.getElementById(id).textContent = String(value);
      }

      function renderStats(data) {
        setText("total-count", data.total);
        setText("santee-count", data.totals.Santee || 0);
        setText("downtown-count", data.totals.Downtown || 0);

        document.querySelectorAll("[data-stat]").forEach((card) => {
          const cardLocation = card.dataset.stat;
          card.hidden = data.location !== "All" && cardLocation !== "All" &&
            cardLocation !== data.location;
        });
        elements.rangeLabel.textContent = `${formatShortDate(data.start)} – ${formatShortDate(data.end)}`;
      }

      function svgElement(name, attributes = {}) {
        const element = document.createElementNS("http://www.w3.org/2000/svg", name);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        return element;
      }

      function renderChart(series) {
        elements.chart.replaceChildren();
        const values = series.map((point) => point.total);
        const maximum = Math.max(1, ...values);
        if (!values.some((value) => value > 0)) {
          const empty = document.createElement("div");
          empty.className = "empty-chart";
          empty.textContent = "No leads were received during this date range.";
          elements.chart.append(empty);
          return;
        }

        const width = 960;
        const height = 300;
        const padding = { top: 18, right: 18, bottom: 40, left: 38 };
        const plotWidth = width - padding.left - padding.right;
        const plotHeight = height - padding.top - padding.bottom;
        const svg = svgElement("svg", {
          viewBox: `0 0 ${width} ${height}`,
          role: "img",
          "aria-label": "Daily lead totals",
        });

        for (let tick = 0; tick <= 4; tick += 1) {
          const y = padding.top + (plotHeight * tick / 4);
          const value = Math.round(maximum * (1 - tick / 4));
          svg.append(svgElement("line", {
            class: "grid-line", x1: padding.left, x2: width - padding.right, y1: y, y2: y,
          }));
          const label = svgElement("text", { x: padding.left - 9, y: y + 4, "text-anchor": "end" });
          label.textContent = value;
          svg.append(label);
        }

        const denominator = Math.max(series.length - 1, 1);
        const points = series.map((point, index) => ({
          x: padding.left + (plotWidth * index / denominator),
          y: padding.top + plotHeight - (point.total / maximum * plotHeight),
          value: point.total,
          date: point.date,
        }));
        const pointString = points.map((point) => `${point.x},${point.y}`).join(" ");
        const areaPoints = `${padding.left},${padding.top + plotHeight} ${pointString} ` +
          `${points[points.length - 1].x},${padding.top + plotHeight}`;
        svg.append(svgElement("polygon", { class: "area", points: areaPoints }));
        svg.append(svgElement("polyline", { class: "line", points: pointString }));

        if (series.length <= 31) {
          points.forEach((point) => {
            const dot = svgElement("circle", { class: "dot", cx: point.x, cy: point.y, r: 4 });
            const title = svgElement("title");
            title.textContent = `${formatShortDate(point.date)}: ${point.value} leads`;
            dot.append(title);
            svg.append(dot);
          });
        }

        const firstLabel = svgElement("text", {
          x: padding.left, y: height - 10, "text-anchor": "start",
        });
        firstLabel.textContent = formatShortDate(series[0].date);
        svg.append(firstLabel);
        const lastLabel = svgElement("text", {
          x: width - padding.right, y: height - 10, "text-anchor": "end",
        });
        lastLabel.textContent = formatShortDate(series[series.length - 1].date);
        svg.append(lastLabel);
        elements.chart.append(svg);
      }

      function addCell(row, className = "") {
        const cell = document.createElement("td");
        cell.className = className;
        row.append(cell);
        return cell;
      }

      function renderRows(records) {
        elements.rows.replaceChildren();
        records.forEach((lead) => {
          const row = document.createElement("tr");
          addCell(row).textContent = formatDateTime(lead.receivedAt);

          const locationCell = addCell(row);
          const badge = document.createElement("span");
          badge.className = "badge";
          badge.textContent = lead.location;
          locationCell.append(badge);

          const contactCell = addCell(row);
          const name = document.createElement("div");
          name.className = "contact-name";
          name.textContent = lead.name || "Name not available";
          contactCell.append(name);
          if (lead.email) {
            const email = document.createElement("a");
            email.className = "contact-link";
            email.href = `mailto:${lead.email}`;
            email.textContent = lead.email;
            contactCell.append(email);
          }
          if (lead.phone) {
            const phone = document.createElement("a");
            phone.className = "contact-link";
            phone.href = `tel:${lead.phone.replace(/[^+\d]/g, "")}`;
            phone.textContent = lead.phone;
            contactCell.append(phone);
          }

          addCell(row, "details").textContent = lead.details || "No message provided";
          elements.rows.append(row);
        });
        elements.noResults.hidden = records.length > 0;
        elements.tableWrap.hidden = records.length === 0;
        elements.resultCount.textContent = `${records.length} lead${records.length === 1 ? "" : "s"}`;
      }

      function filterRows() {
        const query = elements.search.value.toLowerCase().trim();
        if (!query) {
          renderRows(state.records);
          return;
        }
        renderRows(state.records.filter((lead) =>
          [lead.name, lead.email, lead.phone, lead.details, lead.location]
            .some((value) => String(value || "").toLowerCase().includes(query))));
      }

      async function loadLeads() {
        setLoading(true);
        showNotice();
        const parameters = new URLSearchParams({
          start: elements.start.value,
          end: elements.end.value,
          location: elements.location.value,
        });
        try {
          const response = await fetch(`${api.stats}?${parameters}`, {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${state.token}`,
            },
          });
          if (response.status === 401) {
            state.token = "";
            window.sessionStorage.removeItem(sessionStorageKey);
            showLogin();
            return;
          }
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Unable to load leads");

          elements.auth.hidden = true;
          elements.logout.hidden = false;
          elements.content.hidden = false;
          state.records = data.records;
          state.series = data.series;
          renderStats(data);
          renderChart(data.series);
          elements.search.value = "";
          renderRows(data.records);
        } catch (error) {
          showNotice(error.message || "Unable to load leads. Please try again.");
        } finally {
          setLoading(false);
        }
      }

      elements.loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        elements.loginButton.disabled = true;
        elements.authError.textContent = "";
        try {
          const response = await fetch(api.login, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ password: elements.password.value }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Unable to sign in");
          state.token = data.token;
          window.sessionStorage.setItem(sessionStorageKey, data.token);
          elements.password.value = "";
          elements.auth.hidden = true;
          await loadLeads();
        } catch (error) {
          elements.authError.textContent = error.message || "Unable to sign in";
          elements.password.select();
        } finally {
          elements.loginButton.disabled = false;
        }
      });

      elements.logout.addEventListener("click", async () => {
        state.token = "";
        window.sessionStorage.removeItem(sessionStorageKey);
        try {
          await fetch(api.logout, { method: "POST" });
        } finally {
          elements.content.hidden = true;
          showLogin();
        }
      });

      elements.filters.addEventListener("submit", (event) => {
        event.preventDefault();
        loadLeads();
      });
      elements.search.addEventListener("input", filterRows);

      const today = pacificDateString(new Date());
      elements.end.value = today;
      elements.start.value = addDays(today, -29);
      elements.end.max = today;
      if (state.token) {
        loadLeads();
      } else {
        showLogin();
      }
    })();
  
}

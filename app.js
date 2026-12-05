// Pure Vanilla JavaScript — Springfield Tasks
(function () {
  "use strict";

  const STORAGE_KEY = "springfield_tasks_v1";

  const defaultTasks = [
    {
      id: 1,
      title: "Comprar rosquinhas na Lard Lad",
      description: "Caixa com 12 unidades de cobertura rosa antes do turno da tarde.",
      category: "Compras",
      due: "Hoje, 11:30",
      priority: "Alta",
      status: "pendente",
      overdue: false
    },
    {
      id: 2,
      title: "Levar Bart para a escola",
      description: "Deixar o Bart na Escola Primária de Springfield antes das 08h.",
      category: "Família",
      due: "Hoje, 07:45",
      priority: "Alta",
      status: "concluida",
      overdue: false
    },
    {
      id: 3,
      title: "Revisar relatório da Usina Nuclear",
      description: "Verificar indicadores de segurança do Setor 7G para o Sr. Burns.",
      category: "Trabalho",
      due: "Ontem, 17:00",
      priority: "Alta",
      status: "pendente",
      overdue: true
    },
    {
      id: 4,
      title: "Assistir TV com a família",
      description: "Episódio especial de Comichão e Coçadinha na sala de estar.",
      category: "Lazer",
      due: "Hoje, 20:00",
      priority: "Baixa",
      status: "pendente",
      overdue: false
    },
    {
      id: 5,
      title: "Passar no Kwik-E-Mart",
      description: "Comprar Squishee de cereja e leite para a Maggie.",
      category: "Compras",
      due: "Hoje, 16:30",
      priority: "Média",
      status: "andamento",
      overdue: false
    },
    {
      id: 6,
      title: "Resolver pendências do trabalho",
      description: "Responder e-mails do Smithers e arquivar planilhas de turno.",
      category: "Trabalho",
      due: "Amanhã, 10:00",
      priority: "Média",
      status: "andamento",
      overdue: false
    }
  ];

  let tasks = loadTasks();
  let activeFilter = "todas";
  let activeNav = "todas";
  let activeCategory = "";

  // DOM Elements
  const taskListContainer = document.getElementById("taskListContainer");
  const searchInput = document.getElementById("searchInput");
  const newTaskForm = document.getElementById("newTaskForm");
  const taskDateInput = document.getElementById("taskDateInput");
  const clearCategoryBtn = document.getElementById("clearCategoryBtn");
  const listHeading = document.getElementById("listHeading");

  function loadTasks() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // Fallback to default tasks if localStorage is unavailable
    }
    return defaultTasks.map(function (t) {
      return Object.assign({}, t);
    });
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function priorityClass(priority) {
    if (priority === "Alta") return "badge-priority-alta";
    if (priority === "Média") return "badge-priority-media";
    return "badge-priority-baixa";
  }

  function statusLabel(status) {
    if (status === "concluida") return "Concluída";
    if (status === "andamento") return "Em andamento";
    return "Pendente";
  }

  function toggleTask(id) {
    const task = tasks.find(function (t) {
      return t.id === id;
    });
    if (!task) return;

    task.status = task.status === "concluida" ? "pendente" : "concluida";
    if (task.status === "concluida") {
      task.overdue = false;
    }
    saveTasks();
    renderTasks();
  }

  function deleteTask(id) {
    const idx = tasks.findIndex(function (t) {
      return t.id === id;
    });
    if (idx !== -1) {
      tasks.splice(idx, 1);
      saveTasks();
      renderTasks();
    }
  }

  function updateSummary() {
    const total = tasks.length;
    const completed = tasks.filter(function (t) {
      return t.status === "concluida";
    }).length;
    const pending = tasks.filter(function (t) {
      return t.status !== "concluida";
    }).length;
    const overdue = tasks.filter(function (t) {
      return t.overdue && t.status !== "concluida";
    }).length;

    document.getElementById("countTotal").textContent = total;
    document.getElementById("countPending").textContent = pending;
    document.getElementById("countCompleted").textContent = completed;
    document.getElementById("countOverdue").textContent = overdue;

    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    document.getElementById("progressPercent").textContent = pct + "%";
    const progressBar = document.getElementById("progressBarFill");
    progressBar.style.width = pct + "%";
    progressBar.parentElement.setAttribute("aria-valuenow", String(pct));

    const banner = document.getElementById("homerBannerText");
    const feedback = document.getElementById("progressFeedback");

    if (total === 0) {
      banner.textContent = "Nenhuma tarefa cadastrada. Que tal adicionar algo para hoje, Homer?";
      feedback.textContent = "Adicione sua primeira tarefa para começar o dia.";
    } else if (pct === 100) {
      banner.textContent = "Woohoo! Todas as tarefas concluídas! Uma rosquinha para comemorar!";
      feedback.textContent = "100% concluído! Você merece uma caixa inteira da Lard Lad.";
    } else {
      banner.textContent = "D'oh! Você ainda tem " + pending + " tarefa(s) pendente(s)! Não deixe tudo para amanhã, Homer!";
      feedback.textContent = "Excelente! Continue assim para ganhar sua rosquinha.";
    }
  }

  function getFilteredTasks() {
    const query = (searchInput.value || "").toLowerCase().trim();

    return tasks.filter(function (task) {
      const matchesStatus = activeFilter === "todas" || task.status === activeFilter;
      const matchesCategory = !activeCategory || task.category === activeCategory;
      const matchesQuery =
        !query ||
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query) ||
        task.category.toLowerCase().includes(query);

      let matchesNav = true;
      if (activeNav === "hoje") {
        matchesNav = task.due.toLowerCase().indexOf("hoje") !== -1;
      } else if (activeNav === "importantes") {
        matchesNav = task.priority === "Alta";
      } else if (activeNav === "concluidas") {
        matchesNav = task.status === "concluida";
      }

      return matchesStatus && matchesCategory && matchesQuery && matchesNav;
    });
  }

  function renderTasks() {
    const filtered = getFilteredTasks();

    if (filtered.length === 0) {
      taskListContainer.innerHTML =
        '<div class="p-4 text-center rounded-3 bg-light border">' +
        '<p class="mb-0 text-muted small">Nenhuma tarefa encontrada por aqui. Que tal uma pausa no Moe?</p>' +
        "</div>";
      updateSummary();
      return;
    }

    taskListContainer.innerHTML = filtered
      .map(function (task) {
        const isDone = task.status === "concluida";
        const dueClass = task.overdue && !isDone ? "text-danger fw-semibold" : "text-muted";

        return (
          '<article class="task-card p-3 ' + (isDone ? "is-done" : "") + '">' +
          '  <div class="d-flex align-items-start justify-content-between gap-3">' +
          '    <div class="d-flex align-items-start gap-3 min-w-0 flex-grow-1">' +
          '      <button type="button" class="task-check-btn mt-1 ' + (isDone ? "checked" : "") + '" data-action="toggle" data-id="' + task.id + '" aria-label="' + (isDone ? "Desmarcar tarefa" : "Concluir tarefa") + '">' +
          (isDone ? '<i class="fa-solid fa-check fa-xs"></i>' : "") +
          "      </button>" +
          '      <div class="min-w-0 flex-grow-1">' +
          '        <div class="d-flex flex-wrap align-items-center gap-2">' +
          '          <h3 class="task-title mb-0">' + escapeHtml(task.title) + "</h3>" +
          '          <span class="badge rounded-pill ' + priorityClass(task.priority) + '">' + escapeHtml(task.priority) + "</span>" +
          "        </div>" +
          '        <p class="small text-muted mt-1 mb-2">' + escapeHtml(task.description) + "</p>" +
          '        <div class="d-flex flex-wrap align-items-center gap-3 extra-small">' +
          '          <span class="badge rounded-pill badge-category">' + escapeHtml(task.category) + "</span>" +
          '          <span class="' + dueClass + '"><i class="fa-regular fa-clock me-1"></i>' + escapeHtml(task.due) + "</span>" +
          '          <span class="text-muted">• ' + statusLabel(task.status) + "</span>" +
          "        </div>" +
          "      </div>" +
          "    </div>" +
          '    <button type="button" class="btn btn-sm btn-outline-danger border-0 rounded-circle flex-shrink-0" data-action="delete" data-id="' + task.id + '" aria-label="Excluir tarefa" title="Excluir tarefa">' +
          '      <i class="fa-regular fa-trash-can"></i>' +
          "    </button>" +
          "  </div>" +
          "</article>"
        );
      })
      .join("");

    updateSummary();
  }

  // Event Delegation for task actions
  taskListContainer.addEventListener("click", function (event) {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.getAttribute("data-id"));
    const action = btn.getAttribute("data-action");
    if (action === "toggle") toggleTask(id);
    if (action === "delete") deleteTask(id);
  });

  // Search input
  searchInput.addEventListener("input", renderTasks);

  // Status filter tabs
  document.querySelectorAll(".filter-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      activeFilter = tab.getAttribute("data-filter");
      document.querySelectorAll(".filter-tab").forEach(function (t) {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      renderTasks();
    });
  });

  // Sidebar navigation
  document.querySelectorAll(".nav-link-springfield").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      activeNav = link.getAttribute("data-nav") || "todas";

      document.querySelectorAll(".nav-link-springfield").forEach(function (l) {
        l.classList.remove("active");
      });
      link.classList.add("active");

      const titles = {
        todas: "Minhas tarefas",
        hoje: "Tarefas de hoje",
        importantes: "Tarefas importantes",
        concluidas: "Tarefas concluídas"
      };
      listHeading.textContent = titles[activeNav] || "Minhas tarefas";

      // Close offcanvas on mobile after clicking
      const offcanvasEl = document.getElementById("sidebarOffcanvas");
      if (offcanvasEl && window.bootstrap) {
        const instance = window.bootstrap.Offcanvas.getInstance(offcanvasEl);
        if (instance) instance.hide();
      }

      renderTasks();
    });
  });

  // Category chips
  document.querySelectorAll(".category-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      const cat = chip.getAttribute("data-category");
      if (activeCategory === cat) {
        activeCategory = "";
        chip.classList.remove("active");
        clearCategoryBtn.classList.add("d-none");
      } else {
        activeCategory = cat;
        document.querySelectorAll(".category-chip").forEach(function (c) {
          c.classList.remove("active");
        });
        chip.classList.add("active");
        clearCategoryBtn.classList.remove("d-none");
      }
      renderTasks();
    });
  });

  clearCategoryBtn.addEventListener("click", function () {
    activeCategory = "";
    document.querySelectorAll(".category-chip").forEach(function (c) {
      c.classList.remove("active");
    });
    clearCategoryBtn.classList.add("d-none");
    renderTasks();
  });

  // Create new task
  newTaskForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const title = document.getElementById("taskTitleInput").value.trim();
    if (!title) return;

    const desc =
      document.getElementById("taskDescInput").value.trim() ||
      "Tarefa adicionada ao painel de Springfield.";
    const category = document.getElementById("taskCategoryInput").value;
    const priority = document.getElementById("taskPriorityInput").value;
    const dateVal = taskDateInput.value;
    const timeVal = document.getElementById("taskTimeInput").value || "15:00";

    const todayStr = new Date().toISOString().split("T")[0];
    const dateLabel = !dateVal || dateVal === todayStr ? "Hoje" : dateVal;

    tasks.unshift({
      id: Date.now(),
      title: title,
      description: desc,
      category: category,
      due: dateLabel + ", " + timeVal,
      priority: priority,
      status: "pendente",
      overdue: false
    });

    saveTasks();
    newTaskForm.reset();
    if (taskDateInput) taskDateInput.value = todayStr;

    const modalEl = document.getElementById("newTaskModal");
    if (modalEl && window.bootstrap) {
      const modalInstance = window.bootstrap.Modal.getInstance(modalEl);
      if (modalInstance) modalInstance.hide();
    }

    renderTasks();
  });

  // Set default date in modal & badge
  (function initDates() {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    if (taskDateInput) taskDateInput.value = todayStr;

    const badge = document.getElementById("currentDateBadge");
    if (badge) {
      badge.textContent = today.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
    }
  })();

  // Compact Calendar
  let calendarDate = new Date();

  function renderCalendar() {
    const grid = document.getElementById("calendarGrid");
    const titleEl = document.getElementById("calendarMonthTitle");
    const todayCountEl = document.getElementById("calendarTodayCount");
    if (!grid || !titleEl) return;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const today = new Date();

    const monthName = calendarDate.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric"
    });
    titleEl.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const weekdays = ["D", "S", "T", "Q", "Q", "S", "S"];
    let html = weekdays
      .map(function (d) {
        return '<span class="calendar-weekday">' + d + "</span>";
      })
      .join("");

    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      html += '<span class="calendar-day is-muted">' + (daysInPrevMonth - i) + "</span>";
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const isToday =
        day === today.getDate() &&
        month === today.getMonth() &&
        year === today.getFullYear();
      html +=
        '<span class="calendar-day' + (isToday ? " is-today" : "") + '">' + day + "</span>";
    }

    grid.innerHTML = html;

    if (todayCountEl) {
      const todayTasksCount = tasks.filter(function (t) {
        return t.due.toLowerCase().indexOf("hoje") !== -1;
      }).length;
      todayCountEl.textContent = "Hoje: " + todayTasksCount + " tarefa(s)";
    }
  }

  const prevMonthBtn = document.getElementById("prevMonthBtn");
  const nextMonthBtn = document.getElementById("nextMonthBtn");
  if (prevMonthBtn) {
    prevMonthBtn.addEventListener("click", function () {
      calendarDate.setMonth(calendarDate.getMonth() - 1);
      renderCalendar();
    });
  }
  if (nextMonthBtn) {
    nextMonthBtn.addEventListener("click", function () {
      calendarDate.setMonth(calendarDate.getMonth() + 1);
      renderCalendar();
    });
  }

  // Weather API (Open-Meteo — free, no API key required)
  function getWeatherInfo(code) {
    if (code === 0) return { desc: "Céu limpo", icon: "fa-sun text-warning" };
    if (code <= 3) return { desc: "Parcialmente nublado", icon: "fa-cloud-sun text-warning" };
    if (code <= 48) return { desc: "Nublado / Neblina", icon: "fa-cloud text-secondary" };
    if (code <= 67 || (code >= 80 && code <= 82)) return { desc: "Chuva", icon: "fa-cloud-rain text-primary" };
    if (code <= 77 || (code >= 85 && code <= 86)) return { desc: "Neve", icon: "fa-snowflake text-info" };
    if (code >= 95) return { desc: "Tempestade", icon: "fa-bolt text-warning" };
    return { desc: "Tempo variável", icon: "fa-cloud-sun text-warning" };
  }

  function fetchWeather(lat, lon, label) {
    const tempEl = document.getElementById("weatherTemp");
    const descEl = document.getElementById("weatherDescription");
    const locEl = document.getElementById("weatherLocation");
    const iconEl = document.getElementById("weatherIcon");
    if (!tempEl || !descEl || !locEl || !iconEl) return;

    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      lat +
      "&longitude=" +
      lon +
      "&current=temperature_2m,weather_code&timezone=auto";

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("Weather request failed");
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.current) return;
        const temp = Math.round(data.current.temperature_2m);
        const info = getWeatherInfo(data.current.weather_code);
        locEl.textContent = label;
        tempEl.textContent = temp + "°C";
        descEl.textContent = info.desc;
        iconEl.className = "fa-solid fa-lg " + info.icon;
      })
      .catch(function () {
        descEl.textContent = "Clima indisponível";
      });
  }

  function fetchCityAndWeather(lat, lon) {
    const geoUrl =
      "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
      lat +
      "&longitude=" +
      lon +
      "&localityLanguage=pt";

    fetch(geoUrl)
      .then(function (res) {
        return res.json();
      })
      .then(function (geo) {
        const city =
          (geo && (geo.city || geo.locality || geo.principalSubdivision)) ||
          "Sua localização";
        fetchWeather(lat, lon, city);
      })
      .catch(function () {
        fetchWeather(lat, lon, "Sua localização");
      });
  }

  function fetchWeatherByIP() {
    fetch("https://get.geojs.io/v1/ip/geo.json")
      .then(function (res) {
        if (!res.ok) throw new Error("IP geo failed");
        return res.json();
      })
      .then(function (geo) {
        if (geo && geo.latitude && geo.longitude) {
          fetchWeather(geo.latitude, geo.longitude, geo.city || "Sua cidade");
        } else {
          fetchWeather(44.0462, -123.022, "Springfield • Setor 7G");
        }
      })
      .catch(function () {
        fetchWeather(44.0462, -123.022, "Springfield • Setor 7G");
      });
  }

  (function initWeather() {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          fetchCityAndWeather(pos.coords.latitude, pos.coords.longitude);
        },
        function () {
          fetchWeatherByIP();
        },
        { timeout: 5000 }
      );
    } else {
      fetchWeatherByIP();
    }
  })();

  renderCalendar();
  renderTasks();
})();

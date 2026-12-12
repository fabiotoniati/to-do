// Pure Vanilla JavaScript (ES Module) — Springfield Tasks
import {
  subscribeToAuth,
  registerWithEmail,
  loginWithEmail,
  loginWithGoogle,
  logoutUser
} from "./js/firebase.js";
import {
  migrateOrSeedTasks,
  subscribeToTasks,
  addTask,
  updateTask,
  deleteTask as removeTask
} from "./js/dbService.js";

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

  let tasks = [];
  let currentUid = null;
  let isLoading = true;
  let loadError = null;
  let unsubscribeTasks = null;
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

  function showActionError(message) {
    console.error(message);
    loadError = message;
    renderTasks();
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

  async function toggleTask(id) {
    if (!currentUid) return;
    const task = tasks.find(function (t) {
      return t.id === id;
    });
    if (!task) return;

    const nextStatus = task.status === "concluida" ? "pendente" : "concluida";
    const updates = { status: nextStatus };
    if (nextStatus === "concluida") {
      updates.overdue = false;
    }

    try {
      await updateTask(currentUid, id, updates);
    } catch (error) {
      showActionError("Não foi possível atualizar a tarefa. Tente novamente.");
    }
  }

  async function deleteTask(id) {
    if (!currentUid) return;
    try {
      await removeTask(currentUid, id);
    } catch (error) {
      showActionError("Não foi possível excluir a tarefa. Tente novamente.");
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
    if (isLoading) {
      taskListContainer.innerHTML =
        '<div class="p-4 text-center rounded-3 bg-light border">' +
        '<div class="spinner-border spinner-border-sm text-primary me-2" role="status" aria-hidden="true"></div>' +
        '<span class="text-muted small">Carregando tarefas do Setor 7G...</span>' +
        "</div>";
      updateSummary();
      return;
    }

    if (loadError) {
      taskListContainer.innerHTML =
        '<div class="p-4 text-center rounded-3 bg-danger-subtle border border-danger-subtle">' +
        '<p class="mb-0 text-danger small fw-semibold">' + escapeHtml(loadError) + "</p>" +
        "</div>";
      updateSummary();
      return;
    }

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
    const id = btn.getAttribute("data-id");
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
  newTaskForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!currentUid) return;

    const title = document.getElementById("taskTitleInput").value.trim();
    if (!title) return;

    const submitBtn = newTaskForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const desc =
      document.getElementById("taskDescInput").value.trim() ||
      "Tarefa adicionada ao painel de Springfield.";
    const category = document.getElementById("taskCategoryInput").value;
    const priority = document.getElementById("taskPriorityInput").value;
    const dateVal = taskDateInput.value;
    const timeVal = document.getElementById("taskTimeInput").value || "15:00";

    const todayStr = new Date().toISOString().split("T")[0];
    const dateLabel = !dateVal || dateVal === todayStr ? "Hoje" : dateVal;

    try {
      await addTask(currentUid, {
        title: title,
        description: desc,
        category: category,
        due: dateLabel + ", " + timeVal,
        priority: priority,
        status: "pendente",
        overdue: false
      });

      newTaskForm.reset();
      if (taskDateInput) taskDateInput.value = todayStr;

      const modalEl = document.getElementById("newTaskModal");
      if (modalEl && window.bootstrap) {
        const modalInstance = window.bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
      }
    } catch (error) {
      showActionError("Erro ao salvar nova tarefa no Firebase.");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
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

  // Weather API (Open-Meteo - free, no API key required)
  function getWeatherInfo(code) {
    if (code === 0) return { desc: "C?u limpo", icon: "fa-sun text-warning" };
    if (code <= 3) return { desc: "Parcialmente nublado", icon: "fa-cloud-sun text-warning" };
    if (code <= 48) return { desc: "Nublado / Neblina", icon: "fa-cloud text-secondary" };
    if (code <= 67 || (code >= 80 && code <= 82)) return { desc: "Chuva", icon: "fa-cloud-rain text-primary" };
    if (code <= 77 || (code >= 85 && code <= 86)) return { desc: "Neve", icon: "fa-snowflake text-info" };
    if (code >= 95) return { desc: "Tempestade", icon: "fa-bolt text-warning" };
    return { desc: "Tempo vari?vel", icon: "fa-cloud-sun text-warning" };
  }

  function getWeatherElements() {
    return {
      tempEl: document.getElementById("weatherTemp"),
      descEl: document.getElementById("weatherDescription"),
      locEl: document.getElementById("weatherLocation"),
      iconEl: document.getElementById("weatherIcon"),
    };
  }

  function setWeatherStatus(message) {
    const els = getWeatherElements();
    if (els.descEl) els.descEl.textContent = message;
  }

  function toCoordinate(value) {
    const num = typeof value === "string" ? parseFloat(value) : value;
    return Number.isFinite(num) ? num : null;
  }

  function fetchWeather(lat, lon, label) {
    const els = getWeatherElements();
    if (!els.tempEl || !els.descEl || !els.locEl || !els.iconEl) return;

    const latitude = toCoordinate(lat);
    const longitude = toCoordinate(lon);
    if (latitude === null || longitude === null) {
      els.locEl.textContent = label || "Localiza??o indispon?vel";
      els.descEl.textContent = "N?o foi poss?vel obter sua localiza??o";
      return;
    }

    const url =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      encodeURIComponent(latitude) +
      "&longitude=" +
      encodeURIComponent(longitude) +
      "&current=temperature_2m,weather_code&timezone=auto";

    els.locEl.textContent = label || "Sua localiza??o";
    setWeatherStatus("Carregando clima...");

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("Weather request failed");
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.current) throw new Error("Weather payload missing");
        const temp = Math.round(data.current.temperature_2m);
        const info = getWeatherInfo(data.current.weather_code);
        els.locEl.textContent = label || "Sua localiza??o";
        els.tempEl.textContent = temp + "?C";
        els.descEl.textContent = info.desc;
        els.iconEl.className = "fa-solid fa-lg " + info.icon;
      })
      .catch(function () {
        els.descEl.textContent = "Clima indispon?vel no momento";
      });
  }

  function formatLocationLabel(geo) {
    if (!geo) return "Sua localiza??o";
    const city = geo.city || geo.locality || geo.town || geo.village || "";
    const region = geo.principalSubdivision || geo.region || geo.state || "";
    const country = geo.countryName || geo.country || "";
    const parts = [];
    if (city) parts.push(city);
    if (region && region !== city) parts.push(region);
    if (!parts.length && country) parts.push(country);
    return parts.length ? parts.join(", ") : "Sua localiza??o";
  }

  function fetchCityAndWeather(lat, lon) {
    const latitude = toCoordinate(lat);
    const longitude = toCoordinate(lon);
    if (latitude === null || longitude === null) {
      fetchWeatherByIP();
      return;
    }

    const geoUrl =
      "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
      encodeURIComponent(latitude) +
      "&longitude=" +
      encodeURIComponent(longitude) +
      "&localityLanguage=pt";

    fetch(geoUrl)
      .then(function (res) {
        if (!res.ok) throw new Error("Reverse geocode failed");
        return res.json();
      })
      .then(function (geo) {
        fetchWeather(latitude, longitude, formatLocationLabel(geo));
      })
      .catch(function () {
        // Se o reverse geocode falhar, ainda mostramos o clima da coordenada detectada.
        fetchWeather(latitude, longitude, "Sua localiza??o");
      });
  }

  function normalizeIpGeo(data) {
    if (!data) return null;
    const lat = toCoordinate(data.latitude ?? data.lat);
    const lon = toCoordinate(data.longitude ?? data.lon ?? data.lng);
    if (lat === null || lon === null) return null;
    return {
      latitude: lat,
      longitude: lon,
      city: data.city || data.locality || data.town || data.village || "",
      principalSubdivision: data.region || data.state || data.principalSubdivision || "",
      countryName: data.country_name || data.countryName || data.country || "",
    };
  }

  function fetchWeatherByIP() {
    const providers = [
      {
        url: "https://get.geojs.io/v1/ip/geo.json",
        parse: function (data) { return normalizeIpGeo(data); },
      },
      {
        url: "https://ipwho.is/",
        parse: function (data) {
          if (!data || data.success === false) return null;
          return normalizeIpGeo(data);
        },
      },
    ];

    let index = 0;

    function tryNext() {
      if (index >= providers.length) {
        const els = getWeatherElements();
        if (els.locEl) els.locEl.textContent = "Localiza??o indispon?vel";
        if (els.descEl) els.descEl.textContent = "Ative a localiza??o para ver o clima local";
        if (els.tempEl) els.tempEl.textContent = "--?C";
        if (els.iconEl) els.iconEl.className = "fa-solid fa-location-dot fa-lg text-warning";
        return;
      }

      const provider = providers[index++];
      fetch(provider.url)
        .then(function (res) {
          if (!res.ok) throw new Error("IP geo failed");
          return res.json();
        })
        .then(function (data) {
          const geo = provider.parse(data);
          if (!geo) throw new Error("IP geo missing coordinates");
          fetchWeather(geo.latitude, geo.longitude, formatLocationLabel(geo));
        })
        .catch(function () {
          tryNext();
        });
    }

    tryNext();
  }

  (function initWeather() {
    const els = getWeatherElements();
    if (els.locEl) els.locEl.textContent = "Detectando localiza??o...";
    if (els.descEl) els.descEl.textContent = "Carregando clima...";
    if (els.tempEl) els.tempEl.textContent = "--?C";

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          fetchCityAndWeather(pos.coords.latitude, pos.coords.longitude);
        },
        function () {
          // Permiss?o negada, timeout ou indispon?vel: usa fallback por IP.
          fetchWeatherByIP();
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 600000,
        }
      );
    } else {
      fetchWeatherByIP();
    }
  })();

  renderCalendar();
  renderTasks();

  // Auth UI & State Management
  const authView = document.getElementById("authView");
  const appContainer = document.getElementById("appContainer");
  const authTabLogin = document.getElementById("authTabLogin");
  const authTabRegister = document.getElementById("authTabRegister");
  const authForm = document.getElementById("authForm");
  const authEmailInput = document.getElementById("authEmailInput");
  const authPasswordInput = document.getElementById("authPasswordInput");
  const authErrorBox = document.getElementById("authErrorBox");
  const authSubmitBtn = document.getElementById("authSubmitBtn");
  const googleLoginBtn = document.getElementById("googleLoginBtn");
  const userEmailDisplay = document.getElementById("userEmailDisplay");
  const logoutBtn = document.getElementById("logoutBtn");

  let authMode = "login"; // "login" | "register"

  function setAuthMode(mode) {
    authMode = mode;
    if (authErrorBox) authErrorBox.classList.add("d-none");
    if (mode === "login") {
      authTabLogin.classList.add("btn-primary", "active");
      authTabLogin.classList.remove("btn-outline-primary");
      authTabRegister.classList.remove("btn-primary", "active");
      authTabRegister.classList.add("btn-outline-primary");
      authSubmitBtn.textContent = "Entrar";
      authPasswordInput.setAttribute("autocomplete", "current-password");
    } else {
      authTabRegister.classList.add("btn-primary", "active");
      authTabRegister.classList.remove("btn-outline-primary");
      authTabLogin.classList.remove("btn-primary", "active");
      authTabLogin.classList.add("btn-outline-primary");
      authSubmitBtn.textContent = "Criar conta";
      authPasswordInput.setAttribute("autocomplete", "new-password");
    }
  }

  function formatAuthError(error) {
    const code = error && error.code ? error.code : "";
    if (code === "auth/email-already-in-use") return "Este e-mail já está cadastrado.";
    if (code === "auth/invalid-email") return "E-mail inválido.";
    if (code === "auth/weak-password") return "A senha deve ter pelo menos 6 caracteres.";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
      return "E-mail ou senha incorretos.";
    }
    if (code === "auth/too-many-requests") return "Muitas tentativas. Aguarde um momento.";
    if (code === "auth/popup-closed-by-user") return "Login com Google cancelado.";
    if (code === "auth/popup-blocked") return "O pop-up foi bloqueado pelo navegador. Libere os pop-ups e tente novamente.";
    return "Erro ao autenticar (" + (code || "desconhecido") + ").";
  }

  if (authTabLogin) authTabLogin.addEventListener("click", () => setAuthMode("login"));
  if (authTabRegister) authTabRegister.addEventListener("click", () => setAuthMode("register"));

  if (authForm) {
    authForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const email = authEmailInput.value.trim();
      const password = authPasswordInput.value;
      if (!email || !password) return;

      authErrorBox.classList.add("d-none");
      authSubmitBtn.disabled = true;
      authSubmitBtn.textContent = authMode === "login" ? "Entrando..." : "Criando conta...";

      try {
        if (authMode === "login") {
          await loginWithEmail(email, password);
        } else {
          await registerWithEmail(email, password);
        }
        authForm.reset();
      } catch (error) {
        authErrorBox.textContent = formatAuthError(error);
        authErrorBox.classList.remove("d-none");
      } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = authMode === "login" ? "Entrar" : "Criar conta";
      }
    });
  }

  if (googleLoginBtn) {
    googleLoginBtn.addEventListener("click", async function () {
      authErrorBox.classList.add("d-none");
      googleLoginBtn.disabled = true;
      try {
        await loginWithGoogle();
      } catch (error) {
        authErrorBox.textContent = formatAuthError(error);
        authErrorBox.classList.remove("d-none");
      } finally {
        googleLoginBtn.disabled = false;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async function () {
      try {
        await logoutUser();
      } catch (error) {
        console.error("Logout error:", error);
      }
    });
  }

  subscribeToAuth(async function (user) {
    if (unsubscribeTasks) {
      unsubscribeTasks();
      unsubscribeTasks = null;
    }

    if (!user) {
      currentUid = null;
      tasks = [];
      isLoading = false;
      loadError = null;
      if (appContainer) appContainer.classList.add("d-none");
      if (authView) authView.classList.remove("d-none");
      return;
    }

    currentUid = user.uid;
    isLoading = true;
    loadError = null;
    if (userEmailDisplay) userEmailDisplay.textContent = user.email || "Usuário";
    if (authView) authView.classList.add("d-none");
    if (appContainer) appContainer.classList.remove("d-none");
    renderTasks();

    try {
      await migrateOrSeedTasks(currentUid, defaultTasks);

      unsubscribeTasks = subscribeToTasks(
        currentUid,
        function (fetchedTasks) {
          tasks = fetchedTasks;
          isLoading = false;
          loadError = null;
          renderTasks();
        },
        function (error) {
          console.error("Firestore subscription error:", error);
          isLoading = false;
          loadError = "Erro ao sincronizar tarefas com o Firebase.";
          renderTasks();
        }
      );
    } catch (error) {
      console.error("Firebase initialization error:", error);
      isLoading = false;
      const detail = error && (error.code || error.message) ? " (" + (error.code || error.message) + ")" : "";
      loadError = "Não foi possível conectar ao Firebase" + detail + ".";
      renderTasks();
    }
  });

(() => {
  "use strict";

  /* =========================================================
     CONFIGURAÇÕES (edite aqui)
     ========================================================= */
  const CONFIG = {
    business: {
      address: "Rua dos Anjos, 456",
      phone: "47 991375967",
      email: "autocoreoficina@gmail.com",
    },
    schedule: {
      0: [],
      1: ["08:00", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30"],
      2: ["08:00", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30"],
      3: ["08:00", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30"],
      4: ["08:00", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30"],
      5: ["08:00", "09:00", "10:00", "11:00", "13:30", "14:30", "15:30", "16:30"],
      6: ["08:00", "09:00", "10:00", "11:00"],
    },
    closedDates: [],
    monthsAhead: 12,
  };

  const SERVICES = [
    {
      id: "revisao",
      name: "Revisão preventiva",
      text: "Inspeção dos principais itens para antecipar falhas e rodar com segurança.",
    },
    {
      id: "oleo",
      name: "Troca de óleo e filtros",
      text: "Substituição de lubrificante e filtros para proteger o motor.",
    },
    {
      id: "freio",
      name: "Sistema de freios",
      text: "Avaliação e manutenção de pastilhas, discos, fluido e componentes.",
    },
    {
      id: "suspensao",
      name: "Suspensão e direção",
      text: "Verificação de amortecedores, folgas, ruídos e comportamento ao dirigir.",
    },
    {
      id: "diagnostico",
      name: "Diagnóstico eletrônico",
      text: "Leitura e análise de falhas nos sistemas eletrônicos do veículo.",
    },
    {
      id: "bateria",
      name: "Bateria e sistema elétrico",
      text: "Testes de bateria, carga, partida e circuitos elétricos.",
    },
    {
      id: "ar",
      name: "Ar-condicionado automotivo",
      text: "Cuidado com a refrigeração, filtros e qualidade do ar na cabine.",
    },
    {
      id: "geral",
      name: "Manutenção geral",
      text: "Avaliação e reparo de itens mecânicos conforme a necessidade do carro.",
    },
    {
      id: "outros",
      name: "Outros",
      text: "Descreva o problema ou serviço desejado para nossa equipe avaliar.",
    },
  ];
  const HIGHLIGHTS = ["revisao", "oleo", "freio", "diagnostico"];
  const TITLES = {
    inicio: "Início",
    servicos: "Serviços",
    agendamento: "Agendamento",
    localizacao: "Localização",
  };
  const LAST_STEP = 6;

  /* =========================================================
     ESTADO (somente em memória)
     ========================================================= */
  const bookings = [];
  let sequence = 0;
  let draft, step, visibleMonth, finished;

  /* =========================================================
     UTILITÁRIOS
     ========================================================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const toISO = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const todayISO = () => toISO(new Date());
  const formatDate = (iso) => fromISO(iso).toLocaleDateString("pt-BR");
  const moment = (date, time) => new Date(`${date}T${time}:00`);
  const serviceName = (id) => SERVICES.find((s) => s.id === id)?.name ?? "";

  let toastTimer;
  function toast(message) {
    const box = $("#toast");
    if (!box) return;
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("show"), 4000);
  }

  /* =========================================================
     NAVEGAÇÃO E MENU
     ========================================================= */
  const isMultiView = () => $$(".view").length > 1;

  const currentRoute = () => {
    const r = location.hash.slice(1);
    return TITLES[r] ? r : "inicio";
  };

  function showView(moveFocus) {
    if (!isMultiView()) return;
    const route = currentRoute();
    $$(".view").forEach((v) => {
      v.hidden = v.dataset.view !== route;
    });
    $$("[data-nav]").forEach((a) =>
      a.dataset.nav === route
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
    document.title = `${TITLES[route]} | AutoCore`;
    closeMenu();
    if (route === "agendamento" && !finished && $("#form")) renderStep();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (moveFocus)
      $(`[data-view="${route}"] h1`)?.focus({ preventScroll: true });
  }

  function setMenu(open) {
    const menu = $("#menu");
    const btn = $("#menu-btn");
    if (!menu || !btn) return;
    menu.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
    btn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    btn.textContent = open ? "Fechar" : "Menu";
  }
  const closeMenu = () => setMenu(false);

  function initNavigation() {
    $("#menu-btn")?.addEventListener("click", () =>
      setMenu(!$("#menu").classList.contains("open")),
    );
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $("#menu")?.classList.contains("open")) {
        closeMenu();
        $("#menu-btn")?.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".topbar")) closeMenu();
      const link = e.target.closest('a[href^="#"]');
      if (!link || !isMultiView()) return;
      closeMenu();
      const route = link.hash.slice(1);
      if (route === "agendamento" && finished && $("#form")) resetBooking();
      if (route === currentRoute()) {
        e.preventDefault();
        showView(true);
      }
    });
    window.addEventListener("hashchange", () => showView(true));
    $("#pular")?.addEventListener("click", () => $("#conteudo")?.focus());
  }

  /* =========================================================
     SERVIÇOS E INFORMAÇÕES DA OFICINA
     ========================================================= */
  function renderServices() {
    const listaServicos = $("#lista-servicos");
    const escolhaServico = $("#escolha-servico");
    const destaques = $("#destaques");

    SERVICES.forEach((s) => {
      if (listaServicos) {
        listaServicos.append(
          el(
            "li",
            { className: "card" },
            el("h2", { textContent: s.name }),
            el("p", { textContent: s.text }),
          ),
        );
      }
      if (escolhaServico) {
        const checkbox = el("input", {
          type: "checkbox",
          name: "serviceId",
          value: s.id,
        });
        escolhaServico.append(
          el(
            "label",
            { className: "choice" },
            checkbox,
            el("span", { textContent: s.name }),
          ),
        );
      }
    });

    if (destaques) {
      SERVICES.filter((s) => HIGHLIGHTS.includes(s.id)).forEach((s) => {
        const link = el(
          "a",
          { href: `agendamentos.html?servico=${s.id}` },
          el(
            "div",
            {},
            el("h3", { textContent: s.name }),
            el("p", { textContent: s.text }),
          ),
        );
        destaques.append(el("li", {}, link));
      });
    }
  }

  const BIZ_LABELS = {
    address: "endereço da oficina",
    phone: "telefone",
    email: "e-mail de contato",
  };
  const valueOrPlaceholder = (value, label) =>
    value
      ? document.createTextNode(value)
      : el("span", {
          className: "placeholder",
          textContent: `[Preencher ${label}]`,
        });

  function renderBusiness() {
    $$("[data-biz]").forEach((node) =>
      node.replaceChildren(
        valueOrPlaceholder(
          CONFIG.business[node.dataset.biz],
          BIZ_LABELS[node.dataset.biz],
        ),
      ),
    );
    const ano = $("#ano");
    if (ano) ano.textContent = new Date().getFullYear();
  }

  /* =========================================================
     DISPONIBILIDADE
     ========================================================= */
  const slotsFor = (iso) =>
    CONFIG.closedDates.includes(iso)
      ? []
      : (CONFIG.schedule[fromISO(iso).getDay()] ?? []);
  const isBooked = (date, time) =>
    bookings.some((b) => b.date === date && b.time === time);
  const isSlotFree = (date, time) =>
    slotsFor(date).includes(time) &&
    !isBooked(date, time) &&
    moment(date, time) > new Date();
  const isDayAvailable = (iso) =>
    iso >= todayISO() && slotsFor(iso).some((t) => isSlotFree(iso, t));

  /* =========================================================
     CALENDÁRIO E HORÁRIOS
     ========================================================= */
  function renderCalendar() {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const now = new Date();
    const offset = (year - now.getFullYear()) * 12 + month - now.getMonth();
    $("#mes-titulo").textContent = visibleMonth.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
    });
    $("#mes-ant").disabled = offset <= 0;
    $("#mes-prox").disabled = offset >= CONFIG.monthsAhead;

    const grid = $("#dias");
    grid.replaceChildren();
    for (let i = 0; i < new Date(year, month, 1).getDay(); i++)
      grid.append(el("span"));
    const total = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= total; day++) {
      const iso = toISO(new Date(year, month, day));
      const available = isDayAvailable(iso);
      const button = el("button", {
        type: "button",
        className: "day",
        textContent: day,
        disabled: !available,
      });
      button.dataset.date = iso;
      button.classList.toggle("today", iso === todayISO());
      button.setAttribute("aria-pressed", draft.date === iso);
      button.setAttribute(
        "aria-label",
        `${formatDate(iso)}, ${available ? "disponível" : "indisponível"}`,
      );
      grid.append(button);
    }
  }

  function renderSlots() {
    const box = $("#horarios");
    box.replaceChildren();
    $("#data-escolhida").textContent = draft.date
      ? fromISO(draft.date).toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";
    if (!draft.date) return;
    slotsFor(draft.date).forEach((time) => {
      const free = isSlotFree(draft.date, time);
      const button = el("button", {
        type: "button",
        className: "slot",
        textContent: time,
        disabled: !free,
      });
      button.dataset.time = time;
      button.setAttribute("aria-pressed", draft.time === time);
      button.setAttribute(
        "aria-label",
        free
          ? time
          : `${time}, ${isBooked(draft.date, time) ? "já reservado" : "indisponível"}`,
      );
      box.append(button);
    });
  }

  function initCalendar() {
    const shift = (n) => {
      visibleMonth = new Date(
        visibleMonth.getFullYear(),
        visibleMonth.getMonth() + n,
        1,
      );
      renderCalendar();
    };
    $("#mes-ant").addEventListener("click", () => shift(-1));
    $("#mes-prox").addEventListener("click", () => shift(1));
    $("#dias").addEventListener("click", (e) => {
      const day = e.target.closest(".day");
      if (!day) return;
      if (draft.date !== day.dataset.date) draft.time = "";
      draft.date = day.dataset.date;
      $("#date-erro").textContent = "";
      renderCalendar();
      renderPreview();
      renderStepper();
      $(`.day[data-date="${draft.date}"]`).focus();
    });
    $("#horarios").addEventListener("click", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot) return;
      draft.time = slot.dataset.time;
      $("#time-erro").textContent = "";
      renderSlots();
      renderPreview();
      renderStepper();
      $(`.slot[data-time="${draft.time}"]`).focus();
    });
  }

  /* =========================================================
     VALIDAÇÃO
     ========================================================= */
  const digits = (v) => v.replace(/\D/g, "");
  const VALIDATORS = {
    serviceId: (v) =>
      Array.isArray(v) && v.length > 0
        ? ""
        : "Escolha pelo menos um serviço para continuar.",
    otherDescription: (v) =>
      !draft.serviceId.includes("outros") || v.trim().length >= 5
        ? ""
        : "Descreva o problema para continuar.",
    name: (v) =>
      v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5
        ? ""
        : "Informe nome e sobrenome.",
    phone: (v) =>
      /^[1-9]{2}\d{8,9}$/.test(digits(v))
        ? ""
        : "Informe um telefone com DDD (10 ou 11 dígitos).",
    email: (v) =>
      !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
        ? ""
        : "Confira o formato do e-mail.",
    brand: (v) => (v.trim() ? "" : "Informe a marca do veículo."),
    model: (v) => (v.trim() ? "" : "Informe o modelo do veículo."),
    year: (v) => {
      const max = new Date().getFullYear() + 1;
      return /^\d{4}$/.test(v) && +v >= 1900 && +v <= max
        ? ""
        : `Informe um ano entre 1900 e ${max}.`;
    },
    plate: (v) =>
      !v || /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/i.test(v.trim())
        ? ""
        : "Use o formato ABC1234 ou ABC1D23.",
    date: (v) =>
      v && isDayAvailable(v) ? "" : "Selecione uma data disponível.",
    time: (v) =>
      v && isSlotFree(draft.date, v) ? "" : "Selecione um horário disponível.",
  };
  const STEP_FIELDS = {
    1: ["serviceId", "otherDescription"],
    2: ["name", "phone", "email"],
    3: ["brand", "model", "year", "plate"],
    4: ["date"],
    5: ["time"],
  };

  function validateField(field) {
    const message = VALIDATORS[field](draft[field]);
    const erroEl = $(`#${field}-erro`);
    if (erroEl) erroEl.textContent = message;
    $(`#${field}`)?.setAttribute("aria-invalid", Boolean(message));
    return !message;
  }
  const isStepValid = (n) =>
    STEP_FIELDS[n].every((f) => !VALIDATORS[f](draft[f]));

  function validateStep(n) {
    const invalid = (STEP_FIELDS[n] ?? []).filter((f) => !validateField(f));
    if (invalid.length) $(`#${invalid[0]}`)?.focus();
    return !invalid.length;
  }

  function formatPhone(value) {
    const d = digits(value).slice(0, 11);
    if (d.length <= 2) return d;
    const cut = d.length > 10 ? 7 : 6;
    return d.length <= cut
      ? `(${d.slice(0, 2)}) ${d.slice(2)}`
      : `(${d.slice(0, 2)}) ${d.slice(2, cut)}-${d.slice(cut)}`;
  }

  /* =========================================================
     FLUXO DO FORMULÁRIO
     ========================================================= */
  function summaryRows(data) {
    const vehicle = [data.brand, data.model, data.year]
      .filter(Boolean)
      .join(" ");
    const selectedServices = (data.serviceId ?? [])
      .map((id) =>
        id === "outros" && data.otherDescription
          ? `Outros — ${data.otherDescription}`
          : serviceName(id),
      )
      .filter(Boolean)
      .join(", ");

    return [
      ["Cliente", data.name],
      ["Contato", [data.phone, data.email].filter(Boolean).join(", ")],
      [
        "Veículo",
        vehicle && data.plate ? `${vehicle}, placa ${data.plate}` : vehicle,
      ],
      ["Serviço", selectedServices],
      ["Data", data.date ? formatDate(data.date) : ""],
      ["Horário", data.time],
    ];
  }
  function fillSummary(target, rows) {
    $(target).replaceChildren(
      ...rows.map(([k, v]) =>
        el(
          "div",
          {},
          el("dt", { textContent: k }),
          el("dd", { textContent: v || "A definir" }),
        ),
      ),
    );
  }
  const renderPreview = () => fillSummary("#previa", summaryRows(draft));

  function reachableStep() {
    for (let n = 1; n < LAST_STEP; n++) if (!isStepValid(n)) return n;
    return LAST_STEP;
  }
  function renderStepper() {
    const reach = reachableStep();
    $$("#stepper button").forEach((b) => {
      const n = +b.dataset.goto;
      b.disabled = n > reach && n !== step;
      b.parentElement.classList.toggle("done", n < reach);
      n === step
        ? b.setAttribute("aria-current", "step")
        : b.removeAttribute("aria-current");
      b.setAttribute("aria-label", `Etapa ${n}: ${$("span", b).textContent}`);
    });
  }

  function renderStep(moveFocus = false) {
    if (draft.date && draft.time && !isSlotFree(draft.date, draft.time))
      draft.time = "";
    step = Math.min(step, reachableStep());
    $$(".step").forEach((s) => {
      s.hidden = +s.dataset.step !== step;
    });
    $("#voltar").hidden = step === 1;
    $("#avancar").textContent =
      step === LAST_STEP ? "Confirmar agendamento" : "Continuar";
    if (step === 4) renderCalendar();
    if (step === 5) renderSlots();
    if (step === LAST_STEP) fillSummary("#revisao", summaryRows(draft));
    renderStepper();
    renderPreview();
    if (moveFocus) {
      $(`.step[data-step="${step}"] legend`).focus({ preventScroll: true });
      $("#stepper").scrollIntoView({ block: "nearest" });
    }
  }

  const syncChoices = () =>
    $$('input[name="serviceId"]').forEach((c) => {
      c.checked = draft.serviceId.includes(c.value);
    });

  function resetBooking() {
    draft = {
      serviceId: [],
      otherDescription: "",
      name: "",
      phone: "",
      email: "",
      brand: "",
      model: "",
      year: "",
      plate: "",
      date: "",
      time: "",
    };
    step = 1;
    finished = false;
    visibleMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    $("#form").reset();
    const campoOutros = $("#campo-outros");
    if (campoOutros) campoOutros.hidden = true;
    $$(".error").forEach((e) => {
      e.textContent = "";
    });
    $$("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
    $("#booking").hidden = false;
    $("#sucesso").hidden = true;
    renderStep();
  }

  function onInput(e) {
    const { name } = e.target;
    if (!(name in draft)) return;

    if (name === "serviceId") {
      draft.serviceId = $$('input[name="serviceId"]:checked').map(
        (c) => c.value,
      );
      $("#serviceId-erro").textContent = "";
      const campoOutros = $("#campo-outros");
      if (campoOutros) {
        const ehOutros = draft.serviceId.includes("outros");
        campoOutros.hidden = !ehOutros;
        if (ehOutros && e.target.value === "outros" && e.target.checked) {
          $("#otherDescription")?.focus();
        } else if (!ehOutros) {
          draft.otherDescription = "";
          if ($("#otherDescription")) $("#otherDescription").value = "";
          if ($("#otherDescription-erro"))
            $("#otherDescription-erro").textContent = "";
        }
      }
    } else {
      let { value } = e.target;
      if (name === "phone") value = e.target.value = formatPhone(value);
      if (name === "year") value = e.target.value = digits(value);
      if (name === "plate") value = value.toUpperCase();
      draft[name] = value;

      if (e.target.getAttribute("aria-invalid") === "true") {
        validateField(name);
      }
    }

    renderPreview();
    renderStepper();
  }

  function onSubmit(e) {
    e.preventDefault();
    if (step < LAST_STEP) {
      if (!validateStep(step)) return;
      step += 1;
      return renderStep(true);
    }
    createBooking();
  }

  function initForm() {
    const form = $("#form");
    form.addEventListener("input", onInput);
    form.addEventListener("submit", onSubmit);
    $("#voltar").addEventListener("click", () => {
      step -= 1;
      renderStep(true);
    });
    $("#stepper").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) {
        step = +b.dataset.goto;
        renderStep(true);
      }
    });
    $("#novo").addEventListener("click", () => {
      resetBooking();
      renderStep(true);
    });
  }

  /* =========================================================
     CRIAÇÃO DO AGENDAMENTO
     ========================================================= */
  function createBooking() {
    if (finished) return;
    const pending = reachableStep();
    if (pending < LAST_STEP) {
      step = pending;
      renderStep(true);
      return toast("Revise esta etapa antes de confirmar.");
    }
    const clean = Object.fromEntries(
      Object.entries(draft).map(([k, v]) => [
        k,
        typeof v === "string" ? v.trim() : v,
      ]),
    );
    const booking = {
      ...clean,
      code: `DEMO-${String(++sequence).padStart(4, "0")}`,
    };
    bookings.push(booking);
    finished = true;
    $("#codigo").textContent = `Código demonstrativo: ${booking.code}`;
    fillSummary("#comprovante", summaryRows(booking));
    $("#booking").hidden = true;
    $("#sucesso").hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });
    $("#sucesso h2").focus({ preventScroll: true });
  }

  /* =========================================================
     INICIALIZAÇÃO
     ========================================================= */
  renderServices();
  renderBusiness();
  initNavigation();

  if ($("#form")) {
    resetBooking();
    initCalendar();
    initForm();

    // Se veio de um destaque na home (?servico=...), já seleciona e vai para etapa 2
    const paramServico = new URLSearchParams(location.search).get("servico");
    if (paramServico && SERVICES.some((s) => s.id === paramServico)) {
      draft.serviceId = [paramServico];
      step = paramServico === "outros" ? 1 : 2;
      syncChoices();
      renderStep();
    }
  }

  showView(false);
})();

/* =========================================================
   SISTEMA MECÂNICO
   ========================================================= */
(() => {
  const container = document.getElementById("lista-mecanico");
  const totalEl = document.getElementById("total-agendamentos");
  if (!container || !totalEl) return;

  const agendamentos = [
    {
      code: "AC-1041",
      service: "Revisão preventiva",
      name: "Carlos Eduardo",
      phone: "(47) 99912-3456",
      vehicle: "Volkswagen Golf 2020 - ABC1D23",
      datetime: "08/12/2026 às 09:00",
      status: "Pendente",
    },
    {
      code: "AC-1042",
      service: "Sistema de freios",
      name: "Mariana Silva",
      phone: "(47) 98845-7890",
      vehicle: "Honda Civic 2022 - XYZ9K88",
      datetime: "08/12/2026 às 14:30",
      status: "Pendente",
    },
  ];

  function render() {
    totalEl.textContent = agendamentos.length;

    container.innerHTML = agendamentos
      .map((item, i) => {
        const statusClass =
          item.status === "Concluído"
            ? "badge-ok"
            : item.status === "Cancelado"
              ? "badge-cancel"
              : "badge-pend";

        return `
          <article class="mec-card">
            <div class="mec-card-head">
              <div>
                <span class="mec-code">${item.code}</span>
                <h3>${item.service}</h3>
              </div>
              <span class="badge ${statusClass}">${item.status}</span>
            </div>
            <dl class="summary">
              <div><dt>Cliente</dt><dd>${item.name} (${item.phone})</dd></div>
              <div><dt>Veículo</dt><dd>${item.vehicle}</dd></div>
              <div><dt>Horário</dt><dd>${item.datetime}</dd></div>
            </dl>
            <div class="actions mec-actions">
              <button type="button" class="btn btn-dark" data-action="concluir" data-index="${i}">Concluir</button>
              <button type="button" class="btn btn-danger" data-action="cancelar" data-index="${i}">Cancelar</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  container.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    agendamentos[idx].status =
      btn.dataset.action === "concluir" ? "Concluído" : "Cancelado";
    render();
  });

  render();
})();
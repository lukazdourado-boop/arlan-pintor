(() => {
  const S = window.SITE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const celular = matchMedia("(max-width: 760px)").matches;
  const fino = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ── Rolagem que toca o vídeo ─────────────────────────────────────────── */
  const cine = $(".cine");
  const canvas = cine && $(".cine-canvas", cine);
  let primeiroQuadro = Promise.resolve();
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const momentos = $$(".momento", cine);
    let alvo = 0, atual = 0, desenhado = -1;

    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };

    const f0 = carregar(0);
    primeiroQuadro = new Promise((ok) => { if (f0.complete) ok(); else { f0.addEventListener("load", ok); f0.addEventListener("error", ok); } });
    const fila = [];
    for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
    let k = 0;
    const lote = () => { for (let n = 0; n < 5 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 60); };
    lote();

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.imageSmoothingQuality = "high";
      desenhado = -1;
      desenhar(Math.round(atual), true);
    };

    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
    }

    const progresso = () => {
      const r = cine.getBoundingClientRect();
      const curso = cine.offsetHeight - innerHeight;
      return Math.min(1, Math.max(0, -r.top / (curso || 1)));
    };

    const atualizarMomentos = (p) => {
      for (const m of momentos) {
        const de = parseFloat(m.dataset.de || 0), ate = parseFloat(m.dataset.ate || 1);
        m.classList.toggle("ativo", p >= de && (p < ate || (ate >= 1 && p >= 1)));
      }
      cine.classList.toggle("andou", p > 0.02);
    };

    const quadro = () => {
      alvo = progresso() * (total - 1);
      atual += (alvo - atual) * 0.16;
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      atualizarMomentos(atual / (total - 1));
      requestAnimationFrame(quadro);
    };

    addEventListener("resize", ajustar);
    ajustar();
    requestAnimationFrame(quadro);
  }

  /* ── Tela de carga ────────────────────────────────────────────────────── */
  const carga = $(".carga");
  if (carga) {
    requestAnimationFrame(() => carga.classList.add("indo"));
    const sair = () => { carga.classList.add("pronto"); document.body.classList.remove("travado"); setTimeout(() => carga.remove(), 1400); };
    document.body.classList.add("travado");
    Promise.race([Promise.all([primeiroQuadro, new Promise((ok) => setTimeout(ok, 1100))]), new Promise((ok) => setTimeout(ok, 3500))]).then(sair);
  }

  /* ── Menu em tela cheia ───────────────────────────────────────────────── */
  const gaveta = $(".gaveta"), burger = $(".burger");
  const menu = (abrir) => {
    gaveta.classList.toggle("aberta", abrir);
    gaveta.setAttribute("aria-hidden", String(!abrir));
    burger.setAttribute("aria-expanded", String(abrir));
    burger.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
    $("span", burger).textContent = abrir ? "Fechar" : "Menu";
    document.body.classList.toggle("menu-aberto", abrir);
    document.body.classList.toggle("travado", abrir);
  };
  if (gaveta && burger) {
    burger.addEventListener("click", () => menu(!gaveta.classList.contains("aberta")));
    $$("a", gaveta).forEach((a) => a.addEventListener("click", () => menu(false)));
    addEventListener("keydown", (e) => { if (e.key === "Escape") menu(false); });
  }

  /* ── Títulos em palavras que sobem ────────────────────────────────────── */
  $$("[data-split]").forEach((el) => {
    const texto = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    texto.forEach((p, i) => {
      const w = document.createElement("span"); w.className = "w";
      const s = document.createElement("span"); s.textContent = p; s.style.setProperty("--i", i);
      w.appendChild(s); el.appendChild(w); el.appendChild(document.createTextNode(" "));
    });
    el.setAttribute("aria-label", texto.join(" "));
  });

  /* ── Frase que acende palavra por palavra ─────────────────────────────── */
  const scrub = $("[data-scrub]");
  let palavras = [];
  if (scrub) {
    const destaque = ["parede", "preparo", "lixar,", "corrigir,", "selar"];
    const txt = scrub.textContent.trim().split(/\s+/);
    scrub.textContent = "";
    palavras = txt.map((p) => {
      const s = document.createElement("span"); s.className = "pal"; s.textContent = p;
      scrub.appendChild(s); scrub.appendChild(document.createTextNode(" "));
      return s;
    });
  }

  /* ── Pingos de tinta (borda da seção amarela) ─────────────────────────── */
  $$("[data-pingos]").forEach((svg) => {
    let sem = 11; const r = () => ((sem = (sem * 9301 + 49297) % 233280) / 233280);
    let x = 0, d = "M0 0 L0 22";
    while (x < 1440) {
      x += 30 + r() * 90; const larg = 18 + r() * 18, alt = 30 + r() * 90;
      if (x + larg > 1440) break;
      d += ` L${x.toFixed(0)} 22 L${x.toFixed(0)} ${alt.toFixed(0)} Q${(x + larg / 2).toFixed(0)} ${(alt + larg * 1.1).toFixed(0)} ${(x + larg).toFixed(0)} ${alt.toFixed(0)} L${(x + larg).toFixed(0)} 22`;
      x += larg;
    }
    d += " L1440 22 L1440 0 Z";
    $("path", svg).setAttribute("d", d);
  });

  /* ── Serviços: a imagem acompanha o item ──────────────────────────────── */
  const serv = $("#serv");
  if (serv) {
    const itens = $$(".serv-item", serv), imgs = $$(".serv-vis img");
    const ativar = (li) => {
      itens.forEach((i) => i.classList.toggle("ativo", i === li));
      imgs.forEach((im) => im.classList.toggle("on", im.dataset.k === li.dataset.img));
    };
    itens.forEach((li) => {
      $("button", li).addEventListener("click", () => ativar(li));
      li.addEventListener("mouseenter", () => fino && ativar(li));
      li.addEventListener("focus", () => ativar(li));
    });
  }

  /* ── Galeria arrastável ───────────────────────────────────────────────── */
  const gal = $("[data-galeria]");
  if (gal) {
    const barra = $(".galeria-barra");
    const atualizar = () => {
      const max = gal.scrollWidth - gal.clientWidth;
      const vis = gal.clientWidth / gal.scrollWidth;
      barra.style.setProperty("--g", (vis + (1 - vis) * (max ? gal.scrollLeft / max : 0)).toFixed(3));
    };
    gal.addEventListener("scroll", atualizar, { passive: true }); atualizar();
    let down = false, sx = 0, sl = 0, moveu = false;
    gal.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") return; down = true; moveu = false; sx = e.clientX; sl = gal.scrollLeft; });
    addEventListener("pointermove", (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) { moveu = true; gal.classList.add("arrastando"); } gal.scrollLeft = sl - dx; });
    addEventListener("pointerup", () => { down = false; gal.classList.remove("arrastando"); });
    gal.addEventListener("click", (e) => { if (moveu) e.preventDefault(); }, true);
    $$(".seta").forEach((b) => b.addEventListener("click", () => gal.scrollBy({ left: +b.dataset.dir * Math.min(gal.clientWidth * 0.8, 520), behavior: "smooth" })));
  }

  /* ── Antes e depois ───────────────────────────────────────────────────── */
  $$("[data-comparar]").forEach((box) => {
    const linha = $(".comparar-linha", box);
    const por = (v) => { v = Math.min(100, Math.max(0, v)); box.style.setProperty("--pos", v + "%"); linha.setAttribute("aria-valuenow", Math.round(v)); };
    const mover = (x) => { const r = box.getBoundingClientRect(); por(((x - r.left) / r.width) * 100); };
    let ativo = false;
    box.addEventListener("pointerdown", (e) => { ativo = true; box.setPointerCapture(e.pointerId); mover(e.clientX); });
    box.addEventListener("pointermove", (e) => { if (ativo) mover(e.clientX); });
    box.addEventListener("pointerup", () => (ativo = false));
    box.addEventListener("pointercancel", () => (ativo = false));
    linha.addEventListener("keydown", (e) => {
      const v = parseFloat(linha.getAttribute("aria-valuenow"));
      if (e.key === "ArrowLeft") por(v - 5);
      if (e.key === "ArrowRight") por(v + 5);
    });
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      let t = 0;
      const f = () => { t += 0.03; por(50 + Math.sin(t * 5) * 22 * Math.max(0, 1 - t)); if (t < 1) requestAnimationFrame(f); else por(50); };
      f();
    }, { threshold: 0.6 }).observe(box);
  });

  /* ── Rolagem: progresso, topo, scrub, trilha, parallax ────────────────── */
  const topo = $(".topo"), whats = $(".whats"), barraP = $(".progresso");
  const trilha = $(".trilha"), paralaxes = $$("[data-parallax]");
  let ultimo = 0;
  const aoRolar = () => {
    const y = scrollY;
    const maxY = document.documentElement.scrollHeight - innerHeight;
    barraP && barraP.style.setProperty("--p", (maxY ? y / maxY : 0).toFixed(4));
    topo && topo.classList.toggle("rolou", y > 40);
    whats && whats.classList.toggle("visivel", y > innerHeight * 0.6);
    ultimo = y;
    if (palavras.length) {
      const r = scrub.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      const n = Math.round(p * palavras.length * 1.05);
      palavras.forEach((w, i) => w.classList.toggle("on", i < n));
    }
    if (trilha) {
      const r = trilha.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (innerHeight * 0.8 - r.top) / (r.height * 0.9)));
      trilha.style.setProperty("--t", t.toFixed(3));
      trilha.querySelector(".trilha-linha i").style.setProperty("--t", t.toFixed(3));
    }
    for (const a of paralaxes) {
      const r = a.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      a.style.transform = `translate3d(0, ${(((r.top + r.height / 2 - innerHeight / 2) / innerHeight) * -70).toFixed(1)}px, 0)`;
    }
  };
  addEventListener("scroll", () => requestAnimationFrame(aoRolar), { passive: true });
  addEventListener("resize", aoRolar);
  aoRolar();

  /* ── Revelar ao rolar ─────────────────────────────────────────────────── */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  $$(".revelar, [data-split]").forEach((el) => io.observe(el));
  $$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Cursor, botões magnéticos, inclinação do retrato ─────────────────── */
  if (fino) {
    const cur = $(".cursor");
    let cx = 0, cy = 0, tx = 0, ty = 0;
    addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; cur.classList.add("ligado"); });
    document.addEventListener("pointerleave", () => cur.classList.remove("ligado"));
    const seguir = () => { cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22; cur.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(seguir); };
    seguir();
    document.addEventListener("pointerover", (e) => cur.classList.toggle("grande", !!e.target.closest("a, button, summary, .comparar, .galeria, .serv-item")));

    $$(".botao, .menu-cta, .seta").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1)}px)`; });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; el.style.transform = `perspective(900px) rotateY(${(x * 14).toFixed(1)}deg) rotateX(${(-y * 10).toFixed(1)}deg)`; });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const link = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    if (whats) whats.href = link;
    $$("[data-whats]").forEach((a) => { a.href = link; a.target = "_blank"; a.rel = "noopener"; });
  }
})();

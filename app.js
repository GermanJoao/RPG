"use strict";

/*
  Mesa do Mestre — base
  Software de mesa digital só para o mestre se situar na visão das coisas.
  Sem framework: HTML + CSS + JavaScript puro, canvas 2D.

  Estado:
    scenes[]  -> { id, name, tokens[], notes }
    token     -> { id, name, x, y, size, color, number, hits, image, note }
  number = número do personagem (2 a 5); hits = porradas (0 a 3);
  image = PNG do token em data URL, enviado pelo mestre.
  Coordenadas dos tokens são do "mundo"; a câmera (pan/zoom) converte
  mundo <-> tela. Salvar/carregar usa localStorage por enquanto.
*/

const STORAGE_KEY = "mesa-do-mestre-v1";
const GRID = 50; // tamanho da célula da grade, em unidades do mundo

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const els = {
  sceneName: document.getElementById("scene-name"),
  sceneList: document.getElementById("scene-list"),
  tokenList: document.getElementById("token-list"),
  inspector: document.getElementById("inspector"),
  masterNotes: document.getElementById("master-notes"),
  diceResult: document.getElementById("dice-result"),
  btnGrid: document.getElementById("btn-grid"),
};

let uid = 1;
const nextId = () => uid++;

function makeToken(name, x, y, color, number = 3, hits = 0, image = "") {
  return { id: nextId(), name, x, y, size: 22, color, number, hits, image, note: "" };
}

const imageCache = new Map();
function tokenImage(token) {
  if (!token.image) return null;
  let img = imageCache.get(token.image);
  if (!img) {
    img = new Image();
    img.onload = () => draw();
    img.src = token.image;
    imageCache.set(token.image, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

function makeScene(name, env = "agencia") {
  return { id: nextId(), name, env, room: null, background: "", tokens: [], notes: "" };
}

/* Salas sorteáveis do meio da tumba: entrada e sala final são fixas,
   o caminho entre elas muda a cada sorteio. */
const ROOM_POOL = [
  { name: "Túmulos dos Guardas", theme: "estatuas", desc: "Caixões de madeira com estátuas ocas de homem-cobra guerreiro.", trap: "Quebrar na mão solta gás venenoso: 1 porrada.", loot: "Amuleto de ouro e esqueleto de cobra dentro de cada estátua." },
  { name: "Túmulo do Erudito", theme: "arquivo", desc: "Estátua oca de homem-cobra erudito magro, pergaminhos virados pó.", trap: "Mesmo gás venenoso das outras estátuas.", loot: "Amuleto de ouro." },
  { name: "Túmulo do Feiticeiro", theme: "feiticeiro", desc: "Estátua de feiticeiro homem-cobra usando um anel de prata.", trap: "Arrancar o anel quebra a estátua e solta o gás.", loot: "Anel da unha bifurcada: vira adaga venenosa, mas cobra preço toda manhã." },
  { name: "Porta Armadilha de Martelo", theme: "porta", desc: "Porta enorme trancada com barra de pedra que precisa de todo mundo levantando junto.", trap: "Martelo de pedra gigante desce do teto nas costas de quem levantou.", loot: "A armadilha pode ser reativada e usada contra monstro depois." },
  { name: "Túmulo do Falso Rei", theme: "tumba-falsa", desc: "Três caixões pintados, o do meio maior e mais ornamentado.", trap: "Cada caixão tem um esqueleto de homem-cobra que acorda brigando.", loot: "Bilhete de pedra: o rei de verdade não dorme onde os ladrões procuram." },
  { name: "Templo Falso", theme: "templo", desc: "Estátua gigante de deus homem-cobra, cruzamento de sapo com vela derretida.", trap: "Nenhuma direta: o perigo é ir embora sem olhar atrás da estátua.", loot: "Passagem secreta sob a estátua descendo para o nível de baixo." },
  { name: "Saguão das Estátuas", theme: "saguao", desc: "Seis estátuas enormes de homem-cobra armado olhando para o grupo, uma desalinhada.", trap: "Daqui pra frente não tem luz natural: sem lanterna, rola no escuro.", loot: "A estátua desalinhada esconde a sala de guarda secreta." },
  { name: "Sala de Guarda Secreta", theme: "guarda", desc: "Antiga sala dos assassinos do templo, mobília apodrecida.", trap: "Escura e vazia, o susto é o silêncio.", loot: "Duas armas de haste em gancho e um ídolo de prata." },
  { name: "Átrio da Tumba", theme: "poco", desc: "Câmara octogonal com piscina de água preta e oleosa no centro, cheiro de alcaçuz.", trap: "Garras de múmia saltam da água e agarram o pescoço de quem chega perto.", loot: "No fundo: cabeça de múmia brava, corrente de ouro e anel do olho que sai da cara e enxerga." },
  { name: "Túmulo de Xisor, o Verde", theme: "xisor", desc: "Caixão de pedra vazio e um disco de electrum embutido na parede da entrada.", trap: "Placa de pressão no chão dispara relâmpago pelo corredor, uma vez só.", loot: "O disco de electrum vale ouro." },
  { name: "Túmulo de Sparamuntar", theme: "sparamuntar", desc: "Passagem desabada, dá pra ouvir um esqueleto homem-cobra batendo do outro lado.", trap: "Ele golpeia assim que enxerga cabeça de criatura viva.", loot: "Bugigangas funerárias valiosas, se o grupo insistir." },
  { name: "Túmulo de Franbinzar", theme: "franbinzar", desc: "Caixão de pedra com os restos mumificados do último governante, mumificação deu errado.", trap: "Ele é uma gosma negra que ataca quem abrir e regenera se não for queimado.", loot: "Anéis presos no corpo gosmento, o resto é cópia de argila." },
  { name: "Sala dos Sacerdotes", theme: "sacerdotes", desc: "Três camas, prateleiras podres e pergaminhos em língua esquecida.", trap: "Nenhuma: sala de respirar e fuçar.", loot: "Ídolo de prata e esmeralda e um pergaminho com nome verdadeiro escondido." },
  { name: "Túmulo Inacabado", theme: "inacabado", desc: "Sala vazia com ferramentas de esculpir enferrujadas no chão.", trap: "Nenhuma: algumas salas estão vazias mesmo.", loot: "Esconderijo de emergência e lugar para guardar suprimento." },
  { name: "Sala dos Guerreiros de Argila", theme: "guerreiros", desc: "Dezoito estátuas de argila em tamanho real em três fileiras, espadas enferrujadas.", trap: "Parece ameaça, mas são ocas e vazias.", loot: "Alçapão escondido sob a estátua do canto." },
  { name: "Escadaria Armadilha", theme: "escadaria", desc: "Escada descendo para a escuridão com vento frio subindo, terceiro degrau solto.", trap: "Peso no degrau solto transforma a escada em rampa lisa com espinhos embaixo.", loot: "Descida para o fundo da tumba, para quem descer direito." },
];

function drawRoomCard() {
  const card = document.getElementById("room-card");
  const scene = activeScene();
  if (!scene || !scene.room) {
    card.textContent = "Nenhuma sala sorteada ainda.";
    return;
  }
  const r = scene.room;
  card.innerHTML = "";
  const title = document.createElement("strong");
  title.textContent = r.name;
  card.append(title, document.createTextNode(r.desc));
  const extra = document.createElement("div");
  extra.textContent = `Armadilha: ${r.trap} Tesouro: ${r.loot}`;
  card.appendChild(extra);
}

const state = {
  scenes: [],
  activeSceneId: null,
  selectedTokenId: null,
  showGrid: true,
  camera: { x: 0, y: 0, zoom: 1 },
};

function activeScene() {
  return state.scenes.find((s) => s.id === state.activeSceneId) || null;
}

function selectedToken() {
  const scene = activeScene();
  if (!scene) return null;
  return scene.tokens.find((t) => t.id === state.selectedTokenId) || null;
}

/* ---------- câmera ---------- */

function worldToScreen(x, y) {
  const { x: cx, y: cy, zoom } = state.camera;
  return { x: (x - cx) * zoom + canvas.clientWidth / 2, y: (y - cy) * zoom + canvas.clientHeight / 2 };
}

function screenToWorld(x, y) {
  const { x: cx, y: cy, zoom } = state.camera;
  return { x: (x - canvas.clientWidth / 2) / zoom + cx, y: (y - canvas.clientHeight / 2) / zoom + cy };
}

function resetView() {
  state.camera = { x: 0, y: 0, zoom: 1 };
  draw();
}

/* ---------- desenho ---------- */

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function drawGrid() {
  const topLeft = screenToWorld(0, 0);
  const bottomRight = screenToWorld(canvas.clientWidth, canvas.clientHeight);
  const startX = Math.floor(topLeft.x / GRID) * GRID;
  const startY = Math.floor(topLeft.y / GRID) * GRID;

  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x <= bottomRight.x; x += GRID) {
    const a = worldToScreen(x, topLeft.y);
    const b = worldToScreen(x, bottomRight.y);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  for (let y = startY; y <= bottomRight.y; y += GRID) {
    const a = worldToScreen(topLeft.x, y);
    const b = worldToScreen(bottomRight.x, y);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  // eixos centrais
  const origin = worldToScreen(0, 0);
  ctx.strokeStyle = "rgba(79,140,255,0.35)";
  ctx.beginPath();
  ctx.moveTo(origin.x, 0);
  ctx.lineTo(origin.x, canvas.clientHeight);
  ctx.moveTo(0, origin.y);
  ctx.lineTo(canvas.clientWidth, origin.y);
  ctx.stroke();
}

function drawToken(token) {
  const pos = worldToScreen(token.x, token.y);
  const radius = token.size * (state.tokenScale || 1) * state.camera.zoom;
  const selected = token.id === state.selectedTokenId;

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = token.color;
  ctx.fill();

  const img = tokenImage(token);
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, pos.x - radius, pos.y - radius, radius * 2, radius * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${Math.max(11, radius * 0.8)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((token.name || "?").trim().charAt(0).toUpperCase() || "?", pos.x, pos.y + 1);
  }

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.lineWidth = selected ? 3 : 2;
  ctx.strokeStyle = selected ? "#ffb84f" : "rgba(255,255,255,0.85)";
  ctx.stroke();

  // nome embaixo
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "#eef1f7";
  const label = `${token.name} · nº ${token.number ?? "?"} · ${"●".repeat(token.hits || 0)}${"○".repeat(Math.max(0, 3 - (token.hits || 0)))}`;
  ctx.fillText(label, pos.x, pos.y + radius + 12);
}

function drawEnvironment() {
  const scene = activeScene();
  if (!scene) return;
  const tl = worldToScreen(-400, -300);
  const br = worldToScreen(400, 300);
  const w = br.x - tl.x;
  const h = br.y - tl.y;

  const DEFAULT_BG = {
    agencia: "https://www.dungeonfog.com/hub/api/v1/image/map/c0096f56217ac32c2e07665fef2d2b03/mpqmp5qg",
    labirinto: "https://seafootgames.com/wp-content/uploads/2022/04/Minotaurs-Maze-72dpi-VTT-FREE-768x1024.jpeg",
  };
  const bgSource = scene.background || (scene.env === "agencia" ? DEFAULT_BG.agencia : scene.env === "labirinto" ? DEFAULT_BG.labirinto : "");
  if (bgSource) {
    const img = tokenImage({ image: bgSource });
    if (img) {
      if (scene.env === "labirinto" && !scene.background) {
        const ih = h * 1.35;
        const iw = ih * 0.75;
        const ix = tl.x + (w - iw) / 2;
        const iy = tl.y - (ih - h) / 2;
        ctx.drawImage(img, ix, iy, iw, ih);
        // sala de começo (topo, cabeça de touro) e sala de fim (embaixo)
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        for (const [label, fx, fy] of [["▶ COMEÇO", 0.5, 0.045], ["🏁 FIM", 0.5, 0.915]]) {
          const lx = ix + iw * fx;
          const ly = iy + ih * fy;
          const tw = ctx.measureText(label).width + 22;
          ctx.fillStyle = "rgba(20,14,4,0.82)";
          ctx.fillRect(lx - tw / 2, ly - 14, tw, 28);
          ctx.strokeStyle = "#e0a83c"; ctx.lineWidth = 1.5;
          ctx.strokeRect(lx - tw / 2, ly - 14, tw, 28);
          ctx.fillStyle = "#f5c95c";
          ctx.fillText(label, lx, ly + 5);
        }
        return;
      }
      ctx.drawImage(img, tl.x, tl.y, w, h);
      if (scene.env !== "agencia") {
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        const label = scene.env === "tumba-entrada" ? "Entrada da tumba"
          : scene.env === "tumba-final" ? "Sala final — o item da agência"
          : (scene.room ? scene.room.name : "Sala da tumba");
        ctx.font = "700 15px system-ui, sans-serif";
        const tw = ctx.measureText(label).width + 24;
        ctx.fillRect(tl.x + w / 2 - tw / 2, tl.y + 10, tw, 30);
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.fillText(label, tl.x + w / 2, tl.y + 31);
        if (scene.env === "tumba-final") {
          ctx.font = "40px system-ui, sans-serif";
          ctx.fillText("👑", tl.x + w / 2, tl.y + h * 0.52);
        }
      }
      return;
    }
  }

  if (scene.env === "agencia") {
    ctx.fillStyle = "#20242e";
    ctx.fillRect(tl.x, tl.y, w, h);
    ctx.strokeStyle = "rgba(140,190,255,0.55)";
    ctx.lineWidth = 2;
    // cubículos de vidro
    for (let i = 0; i < 4; i++) {
      const x = tl.x + w * (0.06 + i * 0.17);
      ctx.strokeRect(x, tl.y + h * 0.08, w * 0.14, h * 0.3);
      ctx.fillStyle = "rgba(120,170,255,0.10)";
      ctx.fillRect(x, tl.y + h * 0.08, w * 0.14, h * 0.3);
    }
    // sala de cafezinho
    ctx.strokeRect(tl.x + w * 0.76, tl.y + h * 0.08, w * 0.18, h * 0.34);
    ctx.fillStyle = "#9aa5b8";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("cafezinho", tl.x + w * 0.85, tl.y + h * 0.24);
    ctx.fillText("cubículos de vidro", tl.x + w * 0.38, tl.y + h * 0.05);
    // mesa de reunião aberta
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.strokeRect(tl.x + w * 0.3, tl.y + h * 0.58, w * 0.4, h * 0.2);
    ctx.fillStyle = "#9aa5b8";
    ctx.fillText("área aberta", tl.x + w * 0.5, tl.y + h * 0.69);
  } else {
    drawTomb(scene, tl, w, h);
    return;
    // (desenho antigo da tumba, substituído pelo renderizador unificado)
    ctx.fillStyle = "#23201c";
    ctx.fillRect(tl.x, tl.y, w, h);
    ctx.strokeStyle = "#4a4238";
    ctx.lineWidth = 10;
    ctx.strokeRect(tl.x + 5, tl.y + 5, w - 10, h - 10);
    ctx.fillStyle = "#ffb84f";
    for (const [fx, fy] of [[0.08, 0.1], [0.92, 0.1], [0.08, 0.9], [0.92, 0.9]]) {
      ctx.beginPath();
      ctx.arc(tl.x + w * fx, tl.y + h * fy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#cbbfa8";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    const label = scene.env === "tumba-entrada" ? "Entrada da tumba"
      : scene.env === "tumba-final" ? "Sala final — o item da agência"
      : (scene.room ? scene.room.name : "Sala da tumba");
    ctx.fillText(label, tl.x + w / 2, tl.y + h * 0.08);
    if (scene.env === "tumba-final") {
      ctx.font = "34px system-ui, sans-serif";
      ctx.fillText("👑", tl.x + w / 2, tl.y + h * 0.5);
    }
  }
}


/* Tumba desenhada no canvas, sempre no mesmo estilo: pedra cinza,
   parede grossa, tocha nos cantos e porta alinhada em cima e embaixo,
   para entrada, salas sorteadas e sala final conversarem entre si. */
function drawTomb(scene, tl, w, h) {
  const u = w / 16; // unidade da grade do mapa
  ctx.fillStyle = "#191713";
  ctx.fillRect(tl.x, tl.y, w, h);
  // piso de pedra
  ctx.fillStyle = "#3a372f";
  ctx.fillRect(tl.x + u, tl.y + u, w - 2 * u, h - 2 * u);
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(tl.x + i * u, tl.y + u);
    ctx.lineTo(tl.x + i * u, tl.y + h - u);
    ctx.stroke();
  }
  for (let i = 1; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(tl.x + u, tl.y + i * (h / 12));
    ctx.lineTo(tl.x + w - u, tl.y + i * (h / 12));
    ctx.stroke();
  }
  // paredes com abertura de porta em cima e embaixo, sempre no centro
  ctx.fillStyle = "#57503f";
  const door = u * 2;
  ctx.fillRect(tl.x, tl.y, w / 2 - door / 2, u);
  ctx.fillRect(tl.x + w / 2 + door / 2, tl.y, w / 2 - door / 2, u);
  ctx.fillRect(tl.x, tl.y + h - u, w / 2 - door / 2, u);
  ctx.fillRect(tl.x + w / 2 + door / 2, tl.y + h - u, w / 2 - door / 2, u);
  ctx.fillRect(tl.x, tl.y, u, h);
  ctx.fillRect(tl.x + w - u, tl.y, u, h);
  // tochas
  for (const [fx, fy] of [[1.6, 1.6], [14.4, 1.6], [1.6, 10.4], [14.4, 10.4]]) {
    const x = tl.x + fx * u;
    const y = tl.y + fy * (h / 12);
    const glow = ctx.createRadialGradient(x, y, 2, x, y, u * 2.2);
    glow.addColorStop(0, "rgba(255,170,60,0.35)");
    glow.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - u * 2.2, y - u * 2.2, u * 4.4, u * 4.4);
    ctx.fillStyle = "#ffb84f";
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  }

  const cx = tl.x + w / 2;
  const cy = tl.y + h / 2;
  const stone = "#6b6350";
  const dark = "#2c2921";
  ctx.textAlign = "center";

  const sarcophagus = (x, y, rw, rh) => {
    ctx.fillStyle = stone;
    ctx.fillRect(x - rw / 2, y - rh / 2, rw, rh);
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    ctx.strokeRect(x - rw / 2, y - rh / 2, rw, rh);
    ctx.strokeRect(x - rw / 4, y - rh / 4, rw / 2, rh / 2);
  };

  if (scene.env === "tumba-entrada") {
    // escada descendo no centro
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#4a4536" : "#57503f";
      ctx.fillRect(cx - u * 1.5, tl.y + u + i * (h / 24), u * 3, h / 24);
    }
    sarcophagus(tl.x + w * 0.22, cy, u * 1.6, u * 3);
    sarcophagus(tl.x + w * 0.78, cy, u * 1.6, u * 3);
  } else if (scene.env === "tumba-final") {
    // tapete vermelho até o pedestal da coroa
    ctx.fillStyle = "#7a2430";
    ctx.fillRect(cx - u, tl.y + h - u, u * 2, -(h / 2 - u));
    ctx.fillStyle = stone;
    ctx.beginPath(); ctx.arc(cx, cy - h * 0.08, u * 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${u * 1.5}px system-ui, sans-serif`;
    ctx.fillText("👑", cx, cy - h * 0.08 + u * 0.55);
    sarcophagus(tl.x + w * 0.2, tl.y + h * 0.28, u * 1.6, u * 3);
    sarcophagus(tl.x + w * 0.8, tl.y + h * 0.28, u * 1.6, u * 3);
  } else {
    const theme = scene.room ? scene.room.theme : "";
    if (theme === "estatuas") {
      for (const fx of [0.2, 0.4, 0.6, 0.8]) sarcophagus(tl.x + w * fx, cy, u * 1.5, u * 2.8);
    } else if (theme === "porta") {
      ctx.fillStyle = dark;
      ctx.fillRect(cx - u * 2.5, cy - u * 0.4, u * 5, u * 0.8);
      ctx.fillStyle = stone;
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.22, u * 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#8a7f63"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, tl.y + u); ctx.lineTo(cx, cy - h * 0.22); ctx.stroke();
    } else if (theme === "tumba-falsa") {
      sarcophagus(cx, cy, u * 2.4, u * 4);
      ctx.font = `${u}px system-ui, sans-serif`;
      ctx.fillText("💀", tl.x + w * 0.18, cy);
      ctx.fillText("💀", tl.x + w * 0.82, cy);
    } else if (theme === "templo") {
      ctx.fillStyle = stone;
      ctx.fillRect(cx - u * 2, tl.y + h * 0.18, u * 4, u * 1.4);
      ctx.font = `${u * 1.2}px system-ui, sans-serif`;
      ctx.fillText("🗿", cx, tl.y + h * 0.18 + u * 0.4);
      ctx.fillStyle = "#7a2430";
      ctx.fillRect(cx - u * 0.8, tl.y + h * 0.18 + u * 1.4, u * 1.6, h * 0.45);
    } else if (theme === "poco") {
      ctx.fillStyle = "#10151c";
      ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.34, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#2e4a5f"; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = `${u}px system-ui, sans-serif`;
      ctx.fillText("✋", cx - w * 0.15, cy);
      ctx.fillText("✋", cx + w * 0.16, cy + h * 0.1);
    } else if (theme === "cobras") {
      ctx.font = `${u * 1.1}px system-ui, sans-serif`;
      for (const [fx, fy] of [[0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75], [0.5, 0.5]]) {
        ctx.fillText("🐍", tl.x + w * fx, tl.y + h * fy);
      }
    } else if (theme === "eco") {
      ctx.font = `${u * 2}px system-ui, sans-serif`;
      ctx.fillText("🔔", cx, cy + u * 0.7);
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 2;
      for (const r of [1.6, 2.6, 3.6]) {
        ctx.beginPath(); ctx.arc(cx, cy, u * r, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (["feiticeiro","saguao","guarda","xisor","sparamuntar","franbinzar","sacerdotes","inacabado","guerreiros","escadaria"].includes(theme)) {
      const icons = { feiticeiro: "🧙", saguao: "🗿", guarda: "⚔️", xisor: "⚡", sparamuntar: "💀", franbinzar: "🫠", sacerdotes: "🛏️", inacabado: "⛏️", guerreiros: "♟️", escadaria: "🪜" };
      if (theme === "guerreiros" || theme === "saguao") {
        ctx.font = `${u * 1.1}px system-ui, sans-serif`;
        for (const fx of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          ctx.fillText(icons[theme], tl.x + w * fx, tl.y + h * 0.38);
          ctx.fillText(icons[theme], tl.x + w * fx, tl.y + h * 0.62);
        }
      } else if (theme === "escadaria") {
        for (let i = 0; i < 7; i++) {
          ctx.fillStyle = i % 2 ? "#4a4536" : "#57503f";
          ctx.fillRect(cx - u * 1.5, tl.y + u + i * (h / 9), u * 3, h / 18);
        }
      } else {
        sarcophagus(cx, cy, u * 2, u * 3.4);
        ctx.font = `${u * 1.6}px system-ui, sans-serif`;
        ctx.fillText(icons[theme], cx, cy + u * 0.55);
      }
    } else if (theme === "arquivo") {
      ctx.fillStyle = "#5a4632";
      for (const fx of [0.14, 0.86]) {
        for (let i = 0; i < 4; i++) ctx.fillRect(tl.x + w * fx - u * 0.7, tl.y + h * (0.16 + i * 0.19), u * 1.4, h * 0.13);
      }
      ctx.font = `${u}px system-ui, sans-serif`;
      ctx.fillText("📜", cx, cy);
    }
  }

  // nome da sala
  const label = scene.env === "tumba-entrada" ? "Entrada da tumba"
    : scene.env === "tumba-final" ? "Sala final — o item da agência"
    : (scene.room ? scene.room.name : "Sala da tumba");
  ctx.font = "700 15px system-ui, sans-serif";
  const tw = ctx.measureText(label).width + 24;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(cx - tw / 2, tl.y + 10, tw, 30);
  ctx.fillStyle = "#fff";
  ctx.fillText(label, cx, tl.y + 31);
}

function draw() {
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  drawEnvironment();
  if (state.showGrid) drawGrid();
  const scene = activeScene();
  if (scene) scene.tokens.forEach(drawToken);
}

/* ---------- painéis ---------- */

function renderScenes() {
  els.sceneList.innerHTML = "";
  for (const scene of state.scenes) {
    const li = document.createElement("li");
    li.textContent = scene.name;
    if (scene.id === state.activeSceneId) li.classList.add("active");
    li.addEventListener("click", () => selectScene(scene.id));
    els.sceneList.appendChild(li);
  }
  const scene = activeScene();
  els.sceneName.textContent = scene ? scene.name : "Cena sem nome";
  els.masterNotes.value = scene ? scene.notes : "";
}

function renderTokens() {
  els.tokenList.innerHTML = "";
  const scene = activeScene();
  if (!scene) return;
  for (const token of scene.tokens) {
    const li = document.createElement("li");
    if (token.id === state.selectedTokenId) li.classList.add("active");
    const dot = document.createElement("span");
    dot.className = "token-dot";
    dot.style.background = token.color;
    const info = document.createElement("small");
    info.textContent = `nº ${token.number ?? "?"} · ${token.hits || 0}/3`;
    li.append(dot, document.createTextNode(token.name), info);
    li.addEventListener("click", () => selectToken(token.id));
    els.tokenList.appendChild(li);
  }
}

function renderInspector() {
  const token = selectedToken();
  if (!token) {
    els.inspector.className = "inspector empty";
    els.inspector.textContent = "Nada selecionado.";
    return;
  }

  els.inspector.className = "inspector";
  els.inspector.innerHTML = `
    <label>Nome <input type="text" id="ins-name" value=""></label>
    <div class="row">
      <label>Cor <input type="color" id="ins-color" value="#4f8cff"></label>
      <label>Escala do personagem <input type="range" id="ins-size" min="10" max="80" step="1"> <span id="ins-size-value"></span></label>
    </div>
    <div class="row">
      <label>Número (2–5) <input type="number" id="ins-number" min="2" max="5" step="1"></label>
      <label>Porradas (0–3) <input type="number" id="ins-hits" min="0" max="3" step="1"></label>
    </div>
    <label>Trocar token PNG <input type="file" id="ins-image" accept="image/png,image/*"></label>
    <label>Nota secreta <input type="text" id="ins-note" placeholder="Só o mestre sabe..."></label>
    <button type="button" class="danger" id="ins-delete">Remover personagem</button>
  `;

  const byId = (id) => document.getElementById(id);
  byId("ins-name").value = token.name;
  byId("ins-color").value = token.color;
  byId("ins-size").value = token.size; byId("ins-size-value").textContent = Math.round(token.size / 22 * 100) + "%";
  byId("ins-number").value = token.number ?? 3;
  byId("ins-hits").value = token.hits || 0;
  byId("ins-note").value = token.note;

  const bind = (id, key, parse = (v) => v) => {
    byId(id).addEventListener("input", (event) => {
      token[key] = parse(event.target.value);
      renderTokens();
      draw();
      save();
    });
  };
  bind("ins-name", "name");
  bind("ins-color", "color");
  bind("ins-size", "size", (v) => Math.max(10, Number(v) || 22));
  byId("ins-size").addEventListener("input", (e) => { byId("ins-size-value").textContent = Math.round(Number(e.target.value) / 22 * 100) + "%"; });
  bind("ins-number", "number", (v) => Math.min(5, Math.max(2, Number(v) || 3)));
  bind("ins-hits", "hits", (v) => Math.min(3, Math.max(0, Number(v) || 0)));
  byId("ins-image").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    token.image = await readFileAsDataURL(file);
    save();
    draw();
  });
  bind("ins-note", "note");

  byId("ins-delete").addEventListener("click", () => {
    const scene = activeScene();
    scene.tokens = scene.tokens.filter((t) => t.id !== token.id);
    state.selectedTokenId = null;
    renderTokens();
    renderInspector();
    draw();
    save();
  });
}

function renderAll() {
  drawRoomCard();
  renderScenes();
  renderTokens();
  renderInspector();
  draw();
}

/* ---------- seleção e criação ---------- */

const PALETTE = ["#4f8cff", "#ff6b6b", "#51cf66", "#ffb84f", "#b197fc", "#4dd0e1", "#f783ac"];

function addTokenAt(x, y) {
  const scene = activeScene();
  if (!scene) return;
  const n = scene.tokens.length + 1;
  const token = makeToken(`Token ${n}`, x, y, PALETTE[(n - 1) % PALETTE.length]);
  scene.tokens.push(token);
  selectToken(token.id);
  save();
}

function selectToken(id) {
  state.selectedTokenId = id;
  renderTokens();
  renderInspector();
  draw();
}

function selectScene(id) {
  state.activeSceneId = id;
  state.selectedTokenId = null;
  renderAll();
}

function addScene() {
  const scene = makeScene(`Cena ${state.scenes.length + 1}`);
  state.scenes.push(scene);
  selectScene(scene.id);
  save();
}

/* ---------- interação no canvas ---------- */

let drag = null; // { mode: "pan" | "token", token?, startX, startY, camX, camY, tokenX, tokenY }

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function tokenAt(screenX, screenY) {
  const scene = activeScene();
  if (!scene) return null;
  const world = screenToWorld(screenX, screenY);
  // de trás pra frente: o último desenhado fica por cima
  for (let i = scene.tokens.length - 1; i >= 0; i--) {
    const t = scene.tokens[i];
    if (Math.hypot(world.x - t.x, world.y - t.y) <= t.size * (state.tokenScale || 1)) return t;
  }
  return null;
}

canvas.addEventListener("pointerdown", (event) => {
  const pos = pointerPos(event);
  const token = tokenAt(pos.x, pos.y);
  canvas.setPointerCapture(event.pointerId);
  if (token) {
    selectToken(token.id);
    drag = { mode: "token", token, startX: pos.x, startY: pos.y, tokenX: token.x, tokenY: token.y };
  } else {
    selectToken(null);
    drag = { mode: "pan", startX: pos.x, startY: pos.y, camX: state.camera.x, camY: state.camera.y };
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (!drag) return;
  const pos = pointerPos(event);
  const dx = (pos.x - drag.startX) / state.camera.zoom;
  const dy = (pos.y - drag.startY) / state.camera.zoom;
  if (drag.mode === "pan") {
    state.camera.x = drag.camX - dx;
    state.camera.y = drag.camY - dy;
  } else {
    drag.token.x = drag.tokenX + dx;
    drag.token.y = drag.tokenY + dy;
  }
  draw();
});

canvas.addEventListener("pointerup", () => { drag = null; save(); });
canvas.addEventListener("pointercancel", () => { drag = null; });

canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  const pos = pointerPos(event);
  const before = screenToWorld(pos.x, pos.y);
  const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
  state.camera.zoom = Math.min(3, Math.max(0.25, state.camera.zoom * factor));
  const after = screenToWorld(pos.x, pos.y);
  state.camera.x += before.x - after.x;
  state.camera.y += before.y - after.y;
  draw();
}, { passive: false });

canvas.addEventListener("dblclick", (event) => {
  const pos = pointerPos(event);
  const world = screenToWorld(pos.x, pos.y);
  addTokenAt(world.x, world.y);
});

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ---------- barra de ferramentas e painéis ---------- */

document.getElementById("btn-add-character").addEventListener("click", () => {
  document.getElementById("char-name").focus();
});

document.getElementById("character-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const scene = activeScene();
  if (!scene) return;
  const name = document.getElementById("char-name").value.trim();
  if (!name) return;
  const number = Math.min(5, Math.max(2, Number(document.getElementById("char-number").value) || 3));
  const hits = Math.min(3, Math.max(0, Number(document.getElementById("char-hits").value) || 0));
  const file = document.getElementById("char-image").files[0];
  const image = file ? await readFileAsDataURL(file) : "";
  const offset = (scene.tokens.length % 8) * 56 - 196;
  const token = makeToken(name, state.camera.x + offset, state.camera.y, PALETTE[scene.tokens.length % PALETTE.length], number, hits, image);
  scene.tokens.push(token);
  event.target.reset();
  document.getElementById("char-number").value = "3";
  document.getElementById("char-hits").value = "0";
  selectToken(token.id);
  save();
});

document.getElementById("btn-add-note").addEventListener("click", () => {
  els.masterNotes.focus();
});

els.btnGrid.addEventListener("click", () => {
  state.showGrid = !state.showGrid;
  els.btnGrid.setAttribute("aria-pressed", String(state.showGrid));
  draw();
});

document.getElementById("btn-reset-view").addEventListener("click", resetView);
document.getElementById("btn-add-scene").addEventListener("click", addScene);

els.masterNotes.addEventListener("input", () => {
  const scene = activeScene();
  if (scene) { scene.notes = els.masterNotes.value; save(); }
});

document.querySelectorAll("[data-env]").forEach((button) => {
  button.addEventListener("click", () => {
    const scene = activeScene();
    if (!scene) return;
    scene.env = button.dataset.env;
    scene.name = button.textContent.trim();
    if (scene.env !== "tumba-sala") scene.room = null;
    renderAll();
    drawRoomCard();
    save();
  });
});


document.getElementById("scene-bg").addEventListener("change", async (event) => {
  const scene = activeScene();
  const file = event.target.files[0];
  if (!scene || !file) return;
  scene.background = await readFileAsDataURL(file);
  draw();
  save();
});

document.querySelectorAll("[data-die]").forEach((button) => {
  button.addEventListener("click", () => {
    const sides = Number(button.dataset.die);
    const qty = Math.min(20, Math.max(1, Number(document.getElementById("dice-qty").value) || 1));
    const mod = Number(document.getElementById("dice-mod").value) || 0;
    const rolls = Array.from({ length: qty }, () => 1 + Math.floor(Math.random() * sides));
    const total = rolls.reduce((a, b) => a + b, 0) + mod;
    els.diceResult.textContent = String(total);
    document.getElementById("dice-detail").textContent =
      `${qty}d${sides}${mod ? (mod > 0 ? `+${mod}` : mod) : ""}: [${rolls.join(", ")}]`;
  });
});

document.getElementById("btn-roll-character").addEventListener("click", () => {
  const token = selectedToken();
  const verdict = document.getElementById("roll-verdict");
  if (!token) {
    verdict.textContent = "Seleciona um personagem primeiro.";
    return;
  }
  const roll = 1 + Math.floor(Math.random() * 6);
  const number = token.number ?? 3;
  els.diceResult.textContent = String(roll);
  document.getElementById("dice-detail").textContent = `${token.name} rolou d6 contra o número ${number}.`;
  verdict.textContent = roll < number
    ? "Abaixo do número: conseguiu pensando, mentindo ou convencendo."
    : roll > number
      ? "Acima do número: conseguiu na força, correndo ou fazendo bagunça."
      : "Igual ao número: conseguiu de um jeito incrível, o jogador narra.";
});

/* ---------- salvar / carregar (localStorage) ---------- */

function save() {
  const data = { scenes: state.scenes, activeSceneId: state.activeSceneId, uid, camera: state.camera, showGrid: state.showGrid, tokenScale: state.tokenScale || 1 };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data.scenes) || data.scenes.length === 0) return false;
    state.scenes = data.scenes;
    state.activeSceneId = data.activeSceneId;
    uid = data.uid || 1000;
    if (data.camera) state.camera = data.camera;
    if (typeof data.tokenScale === "number") state.tokenScale = data.tokenScale;
    if (typeof data.showGrid === "boolean") {
      state.showGrid = data.showGrid;
      els.btnGrid.setAttribute("aria-pressed", String(state.showGrid));
    }
    state.selectedTokenId = null;
    renderAll();
    return true;
  } catch {
    return false;
  }
}

document.getElementById("btn-save").addEventListener("click", save);
document.getElementById("btn-load").addEventListener("click", load);

/* ---------- início ---------- */

function seed() {
  const scene = makeScene("Agência do Mickey");
  scene.tokens.push(
    makeToken("Mickey", -120, -60, "#4f8cff", 5, 0),
    makeToken("Wolverine", 0, -60, "#ffb84f", 2, 0),
    makeToken("Bolsonaro", 120, -60, "#51cf66", 3, 0),
  );
  scene.notes = "NPCs do mestre: Mickey (chefe), Wolverine (guarda-costas), Bolsonaro (pico de graça).";
  state.scenes = [scene];
  state.activeSceneId = scene.id;
}

if (!load()) {
  seed();
  renderAll();
}
const scaleInput = document.getElementById("token-scale");
if (scaleInput) {
  scaleInput.value = Math.round((state.tokenScale || 1) * 100);
  document.getElementById("token-scale-value").textContent = scaleInput.value + "%";
  scaleInput.addEventListener("input", () => {
    state.tokenScale = Number(scaleInput.value) / 100;
    document.getElementById("token-scale-value").textContent = scaleInput.value + "%";
    save(); draw();
  });
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

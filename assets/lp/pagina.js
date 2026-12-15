// Odisse · monta uma landing page a partir da biblioteca de blocos (assets/lp/blocos.js).
// A casca de cada página (ex.: /residencial/index.html, layout "lp") diz só o endereço; o conteúdo vem da API
// (servicos-odisse Worker), na ordem: cópia guardada neste navegador (na hora) → API (confere por baixo).
// Sem cópia, espera a API um instante; se ela não responder, usa a reserva gravada na própria casca.
// ?previa mostra o rascunho (com a senha guardada neste endereço). Desde 24/11/2026 o painel mora no Universo
// (universo.odisse.com.br/catalogo/) e desenha a prévia ele mesmo; este caminho fica para quem ainda tem a senha aqui.

import { desenharPagina, faqLd, esc, cartaoServico, marca, aplicarMarca, MARCA } from './blocos.js';

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = LOCAL ? `http://${location.hostname}:8787` : (window.Odisse?.API || 'https://servicos-odisse.reservaprojectbasework.workers.dev');
const raiz = document.getElementById('lp');
const busca = new URLSearchParams(location.search);
const slug = (raiz.dataset.pagina || busca.get('p') || '').toLowerCase();
const previa = busca.has('previa');
const CHAVE = `lp:${slug}`;
let mostrado = '';

const ler = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

function meta(nome, valor) {
  let m = document.querySelector(`meta[name="${nome}"]`);
  if (!m) { m = document.createElement('meta'); m.name = nome; document.head.appendChild(m); }
  m.content = valor;
}

function mostrar(pagina) {
  if (!pagina || !Array.isArray(pagina.blocos)) return;
  const assinatura = JSON.stringify([pagina, marca]);
  if (assinatura === mostrado) return;
  mostrado = assinatura;
  raiz.classList.remove('lp-carregando');
  document.body.dataset.esquema = marca.principal;
  meta('theme-color', getComputedStyle(document.body).backgroundColor);
  raiz.innerHTML = (previa ? '<div class="lp-aviso-previa">Prévia do rascunho — ainda não publicado</div>' : '') + desenharPagina(pagina, { api: API });
  if (pagina.titulo) document.title = pagina.titulo;
  if (pagina.descricao) meta('description', pagina.descricao);
  const ld = faqLd(pagina);
  document.getElementById('lp-faq')?.remove();
  if (ld) {
    const s = document.createElement('script');
    s.type = 'application/ld+json'; s.id = 'lp-faq'; s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }
  gridServicos();
  flutuante();
}

// ---------------------------------------------------------------- grid de serviços (bloco Abertura com serviços)
const CHAVE_GRID = 'servicos-grid';
let produtosGrid = ler(CHAVE_GRID);
let gridPedido = false;

function desenharGrid() {
  const el = raiz.querySelector('[data-grid-servicos]');
  if (!el || !produtosGrid?.length) return;
  el.innerHTML = produtosGrid.map((p) => cartaoServico(p, p.imagem?.url || '', p.externo ? ' target="_blank" rel="noopener"' : '')).join('');
  el.classList.toggle('muitos', produtosGrid.length > 4);
  el.style.setProperty('--colunas', Math.min(produtosGrid.length, 4));
}

function gridServicos() {
  if (!raiz.querySelector('[data-grid-servicos]')) return;
  desenharGrid();
  if (gridPedido) return;
  gridPedido = true;
  fetch(`${API}/api/produtos`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      if (!Array.isArray(d?.produtos)) return;
      produtosGrid = d.produtos;
      guardar(CHAVE_GRID, produtosGrid);
      desenharGrid();
    })
    .catch(() => { /* fica a última cópia */ });
}

// ---------------------------------------------------------------- WhatsApp flutuante
// some enquanto houver outro botão de contato na tela (na abertura, no fim dos módulos), os cartões de serviço ou o rodapé
let vigia = null;
function flutuante() {
  const bt = raiz.querySelector('.lp-flutuante');
  vigia?.disconnect();
  if (!bt || !('IntersectionObserver' in window)) return;
  bt.classList.add('escondido'); // só aparece depois da primeira conferência
  const avista = new Set();
  vigia = new IntersectionObserver((es) => {
    for (const e of es) avista[e.isIntersecting ? 'add' : 'delete'](e.target);
    bt.classList.toggle('escondido', avista.size > 0);
  });
  raiz.querySelectorAll('.lp-botoes, .lp-grade-servicos, .lp-rodape').forEach((x) => vigia.observe(x));
}

// ---------------------------------------------------------------- marca: a última cópia na hora, a nova por baixo
const CHAVE_MARCA = 'lp:marca';
function usarMarca(d) { try { aplicarMarca(d); return true; } catch (e) { console.warn('marca:', e); return false; } }
async function marcaNova() {
  const r = await fetch(`${MARCA}/odisse.json`);
  if (!r.ok) throw new Error(`marca: erro ${r.status}`);
  const d = await r.json();
  if (usarMarca(d)) guardar(CHAVE_MARCA, d);
}

// ---------------------------------------------------------------- carga

function reserva() {
  try { return JSON.parse(document.getElementById('lp-reserva')?.textContent || 'null'); } catch { return null; }
}

async function daApi() {
  if (previa) {
    const senha = ler('servicos-painel-senha');
    const r = await fetch(`${API}/api/admin/previa/${encodeURIComponent(slug)}`, { headers: { Authorization: `Bearer ${senha || ''}` }, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 401 ? 'Abra a prévia pelo Catálogo de serviços no Universo (universo.odisse.com.br/catalogo/).' : `erro ${r.status}`);
    return (await r.json()).pagina;
  }
  const r = await fetch(`${API}/api/paginas/${encodeURIComponent(slug)}`);
  if (!r.ok) throw new Error(`erro ${r.status}`);
  return (await r.json()).pagina;
}

(async function iniciar() {
  if (!slug) { raiz.innerHTML = '<p style="padding:48px" data-estilo="corpo">Página não informada.</p>'; return; }
  const guardada = ler(CHAVE_MARCA);
  if (guardada) usarMarca(guardada);
  const pedidoMarca = marcaNova().catch(() => { /* fica a última cópia, ou a reserva */ });
  if (!previa) mostrar(ler(CHAVE));
  const pedido = daApi();
  if (!mostrado) {
    const espera = new Promise((ok) => setTimeout(ok, 1500));
    await Promise.race([pedido.catch(() => {}), espera]);
  }
  try {
    const p = await pedido;
    if (!guardada) await Promise.race([pedidoMarca, new Promise((ok) => setTimeout(ok, 1500))]);
    if (!previa) guardar(CHAVE, p);
    mostrar(p);
  } catch (e) {
    if (previa) { raiz.innerHTML = `<p style="padding:48px" data-estilo="corpo">${esc(e.message)}</p>`; return; }
    if (!mostrado) mostrar(reserva());
    if (!mostrado) raiz.innerHTML = '<p style="padding:48px" data-estilo="corpo">Não consegui carregar esta página. Tente de novo em instantes.</p>';
  }
  // a marca que chegou depois (ou mudou desde a última visita) redesenha a página; sem mudança, nada acontece
  await pedidoMarca;
  const atual = previa ? null : ler(CHAVE) || reserva();
  if (mostrado && atual) mostrar(atual);
})();

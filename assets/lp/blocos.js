// Odisse · Biblioteca de módulos das landing pages (servicos.odisse.com.br)
// ("módulo" aqui, para não confundir com o Bloco da interface do Universo; no código e nos dados ficou "bloco")
//
// A RAIZ de todas as landing pages. Cada tipo de módulo diz:
//   - os campos que o painel mostra (formulário simples, sem mexer na página);
//   - o exemplo (para a Biblioteca de blocos e para o bloco novo);
//   - o desenho (o HTML que o site monta, com as classes de assets/lp/blocos.css).
// Mudou aqui (ou no blocos.css), mudaram todas as páginas: elas guardam só a lista de blocos e os textos.
//
// Usado por: assets/lp/pagina.js (site), painel/painel.js (montador) e worker/index.js (limpeza ao gravar).
// Por isso este arquivo não toca em window nem em document.
//
// Marca: cores, estilos de texto, logos e contatos vêm de marca.odisse.com.br. As peças recebem data-esquema (o esquema
// principal ou o secundário do núcleo Arquitetos) e data-estilo; nenhuma cor nem fonte aparece aqui ou no blocos.css.
//
// Página = { slug, titulo, descricao, formulario, chamada, whatsapp, textoWhatsapp, blocos: [bloco] }
// Bloco  = { uid, tipo, dados: { ...campos do tipo } }
// Imagem = { ref, w, h } (enviada pelo painel, servida pela API em /img/<ref>) ou { caminho } (arquivo do site)

export const MARCA = 'https://marca.odisse.com.br';

// ---------------------------------------------------------------- marca

// O que as páginas usam do odisse.json. Estes valores são a reserva, para a primeira visita sem resposta da marca;
// lerMarca() troca pelos de verdade.
export const marca = {
  principal: 'branco', secundario: 'azul',
  logo: { arquivo: 'logos/odisse-estudio-01.svg', proprio: false },      // logo principal
  assinatura: { arquivo: 'logos/odisse-estudio-05.svg', proprio: false }, // assinatura vertical
  nome: 'Odisse, Estúdio de Arquitetura e Design', email: 'contato@odisse.com.br', telefone: '+55 83 99122-3088', whatsapp: 'https://wa.me/5583991223088',
  endereco: ['Rua Bananeiras, nº 361 – Sala 107', 'Manaíra, João Pessoa – PB'],
  redes: [['Instagram', 'https://www.instagram.com/odisse.estudio/'], ['TikTok', 'https://www.tiktok.com/@odisse.estudio'], ['YouTube', 'https://www.youtube.com/@odisseestudio']],
};
// a Substack fica de fora (é da Elaia); rede que não está aqui usa o nome dado em Universo › Canais
const REDES = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', pinterest: 'Pinterest', behance: 'Behance',
  threads: 'Threads', facebook: 'Facebook', vimeo: 'Vimeo', x: 'X' };

// os logos são achados pela atribuição: a peça do Arquitetos, se já existe; enquanto falta, a do Estúdio
export function aplicarMarca(d) {
  const arq = d.nucleos.find((n) => n.id === 'arquitetos'), mae = d.nucleos.find((n) => n.marca_mae);
  const peca = (atribuicao) => {
    const de = (n) => n?.logos?.find((l) => l.atribuicao === atribuicao && l.mono);
    const propria = de(arq);
    const { arquivo } = propria || de(mae);
    return { arquivo, proprio: !!propria, medida: d.medidas?.[arquivo] };
  };
  const e = d.endereco, c = d.contato;
  return Object.assign(marca, {
    principal: arq.esquemas?.principal || marca.principal, secundario: arq.esquemas?.secundario || marca.secundario,
    logo: peca('principal'), assinatura: peca('assinatura_vertical'),
    nome: d.nome_completo, email: c.email, telefone: c.telefone, whatsapp: c.whatsapp_link || '',
    endereco: [e.logradouro, `${e.bairro}, ${e.cidade} – ${e.uf}`],
    redes: Object.entries(d.redes).map(([k, u]) => [REDES[k] || d.nomes_canais?.[k], u]).filter(([nome, u]) => nome && /^https:\/\//.test(u)),
  });
}

// A caixa do desenho dentro do arquivo: [viewBox (4 números), caixa (4 números)]. O logo pode vir com a prancheta inteira
// em volta; a caixa (data-caixa, anotada pelo Universo no envio) diz onde está o desenho. Sem ela, vale o viewBox.
export function medirSvg(svg) {
  const abre = (String(svg).match(/<svg\b[^>]*>/i) || [''])[0];
  const ler = (k) => ((abre.match(new RegExp(`\\s${k}\\s*=\\s*"([^"]+)"`, 'i')) || [])[1] || '').trim().split(/[\s,]+/).map(Number);
  const bom = (m) => m.length === 4 && m.every(Number.isFinite) && m[2] > 0 && m[3] > 0;
  const vb = ler('viewBox'), caixa = ler('data-caixa');
  return bom(vb) ? [...vb, ...(bom(caixa) ? caixa : vb)] : null;
}
// odisse.json + as medidas das duas peças usadas aqui (logo principal e assinatura vertical)
export async function buscarMarca() {
  const pegar = async (c) => { const r = await fetch(`${MARCA}/${c}`); if (!r.ok) throw new Error(`marca: erro ${r.status}`); return r; };
  const d = await (await pegar('odisse.json')).json();
  aplicarMarca(d);
  d.medidas = Object.fromEntries(await Promise.all([marca.logo.arquivo, marca.assinatura.arquivo]
    .map(async (arq) => [arq, await pegar(arq).then((r) => r.text()).then(medirSvg).catch(() => null)])));
  return d;
}
export const lerMarca = () => buscarMarca().then(aplicarMarca);

// peça de uma cor, que toma a cor do texto. A altura pedida no CSS é a do desenho, não a do arquivo: a máscara é ampliada e
// deslocada até o desenho preencher a peça. Sem medida (marca fora do ar), o arquivo inteiro, na proporção de reserva.
const PROPORCAO = { logo: 5.49, assinatura: 2.1 };
function pecaDaMarca(qual, classe, rotulo = '') {
  const { arquivo, medida } = marca[qual];
  let caixa = `--prop:${PROPORCAO[qual]}`;
  if (medida) {
    const [X, Y, L, A, x, y, l, a] = medida, n = (v) => +v.toFixed(3);
    const pos = (folga, total, parte) => (Math.abs(total - parte) < 0.01 ? 0 : n((folga / (total - parte)) * 100));
    caixa = `--prop:${n(l / a)};--tam:${n((L / l) * 100)}% ${n((A / a) * 100)}%;--pos:${pos(x - X, L, l)}% ${pos(y - Y, A, a)}%`;
  }
  return `<i class="lp-peca ${classe}" style="--peca:url('${MARCA}/${arquivo}');${caixa}"${rotulo ? ` role="img" aria-label="${rotulo}"` : ' aria-hidden="true"'}></i>`;
}

// ---------------------------------------------------------------- campos

// tipos de campo: texto · area · link · imagem · chave · escolha · textos (lista de linhas) · lista (itens com campos)
const t = (id, rotulo, max, extra = {}) => ({ id, tipo: 'texto', rotulo, max, ...extra });
const a = (id, rotulo, max, extra = {}) => ({ id, tipo: 'area', rotulo, max, ...extra });
const img = (id, rotulo, formato, extra = {}) => ({ id, tipo: 'imagem', rotulo, formato, ...extra });
const lista = (id, rotulo, campos, extra = {}) => ({ id, tipo: 'lista', rotulo, campos, ...extra });

const ROTULO = t('rotulo', 'Rótulo acima do título', 40, { dica: 'Linha curta em maiúsculas, ex.: Como trabalhamos' });
const TITULO = t('titulo', 'Título', 160);
const TEXTO = a('texto', 'Texto', 900);
const BOTOES = { id: 'botoes', tipo: 'chave', rotulo: 'Botões de contato no fim do módulo' };

export const CAMPOS_PAGINA = [
  t('slug', 'Endereço', 60, { dica: 'servicos.odisse.com.br/<endereço>/ — só letras minúsculas, números e hífen' }),
  t('titulo', 'Título na aba do navegador', 90),
  a('descricao', 'Descrição para buscadores', 180),
  { id: 'formulario', tipo: 'link', rotulo: 'Formulário', dica: 'Ex.: /formulario-residencial/. Vazio = sem botão de formulário' },
  t('chamada', 'Texto do botão do formulário', 40),
  { id: 'whatsapp', tipo: 'chave', rotulo: 'Botão de WhatsApp ao lado' },
  t('textoWhatsapp', 'Texto do botão de WhatsApp', 40),
];

// ---------------------------------------------------------------- utilidades

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// texto longo: linha em branco separa parágrafos; quebra simples vira <br>
const paras = (s, classe) => String(s ?? '').trim().split(/\n\s*\n/).filter(Boolean)
  .map((p) => `<p${classe ? ` class="${classe}"` : ''}>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const linha = (s) => esc(s).replace(/\n/g, '<br>');
// a medida não vai para caixa alta com o título: m², km
const numero = (s) => esc(s).replace(/(\d\s*)(m²|m2|km|ha)(?![\p{L}\d])/giu, (_, n, u) => `${n}<span class="lp-unidade">${u}</span>`);
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const uid = () => Math.random().toString(36).slice(2, 10);

export function urlImagem(im, api) {
  if (!im) return '';
  if (im.ref) return `${api}/img/${encodeURIComponent(im.ref)}`;
  if (im.dataUrl) return im.dataUrl;
  if (im.caminho) return encodeURI(im.caminho);
  return '';
}

const SETA = '<span aria-hidden="true">→</span>';
const ZAP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35z"/><path d="M12 2C6.48 2 2 6.48 2 12c0 1.9.53 3.67 1.44 5.18L2 22l4.96-1.42A9.94 9.94 0 0 0 12 22c5.53 0 10.01-4.48 10.01-10S17.53 2 12 2zm0 18.13a8.08 8.08 0 0 1-4.13-1.13l-.3-.18-3.01.86.8-2.94-.19-.3a8.09 8.09 0 0 1-1.24-4.44c0-4.47 3.64-8.12 8.13-8.12 2.17 0 4.21.85 5.75 2.38a8.08 8.08 0 0 1 2.38 5.75c0 4.47-3.64 8.12-8.19 8.12z"/></svg>';

// botões de contato da página: formulário (cheio, no acento) e WhatsApp (contorno); sem formulário, o WhatsApp vira o principal
function botoes(ctx, { texto, classe = '' } = {}) {
  const pg = ctx.pagina;
  const partes = [];
  if (pg.formulario) partes.push(`<a href="${esc(pg.formulario)}" class="lp-botao principal" data-estilo="botao">${esc(texto || pg.chamada || 'Quero Solicitar um Orçamento')} ${SETA}</a>`);
  if (pg.whatsapp !== false && marca.whatsapp) {
    const principal = !pg.formulario;
    const rot = principal && texto ? texto : (pg.textoWhatsapp || 'Quero Falar no WhatsApp');
    partes.push(`<a href="${esc(marca.whatsapp)}" class="lp-botao ${principal ? 'principal' : 'zap'}" data-estilo="botao" target="_blank" rel="noopener">${principal ? '' : ZAP}${esc(rot)}${principal ? ` ${SETA}` : ''}</a>`);
  }
  if (!partes.length) return '';
  return `<div class="lp-botoes${classe ? ` ${classe}` : ''}">${partes.join('')}</div>`;
}

function imagemOu(im, ctx, rotulo, classe = '', alt = '') {
  const u = urlImagem(im, ctx.api);
  if (u) return `<div class="lp-foto ${classe}"><img src="${esc(u)}" alt="${esc(alt || rotulo)}" loading="lazy" decoding="async"></div>`;
  return `<div class="lp-foto vazia ${classe}"><span data-estilo="apoio">Imagem<br>${esc(rotulo)}</span></div>`;
}

// título à esquerda e texto à direita; empilhado quando o módulo já tem outra coluna ao lado
function cabecalho(d, { empilhado } = {}) {
  const partes = `${d.rotulo ? `<div class="lp-rotulo" data-estilo="rotulo">${esc(d.rotulo)}</div>` : ''}`
    + `${d.titulo ? `<h2 class="lp-titulo" data-estilo="titulo-secao">${linha(d.titulo)}</h2>` : ''}`
    + `${d.texto ? `<div class="lp-texto">${paras(d.texto)}</div>` : ''}`;
  return partes && `<div class="lp-cab${empilhado ? ' empilhado' : ''}">${partes}</div>`;
}

// título da abertura com mais de uma frase: a primeira é o título; o resto vira subtítulo, dentro do mesmo h1
function tituloAbertura(texto) {
  const m = String(texto ?? '').trim().match(/^([^.!?\n]{8,}[.!?])\s+(\S[\s\S]*)$/);
  const [um, resto] = m ? [m[1], m[2]] : [texto, ''];
  return `<h1><span class="lp-abertura-titulo" data-estilo="titulo-pagina" style="display:block">${linha(um)}</span>${resto ? ` <span class="lp-abertura-sub" data-estilo="subtitulo" style="display:block">${linha(resto)}</span>` : ''}</h1>`;
}

// ---------------------------------------------------------------- tipos de bloco

export const TIPOS = [
  {
    id: 'abertura', nome: 'Abertura', grupo: 'Topo', topo: true, unico: true,
    desc: 'Primeira tela inteira, no esquema secundário: imagem larga no topo e, abaixo, o título de um lado e o texto com os botões de contato do outro.',
    campos: [
      img('imagem', 'Imagem', 'paisagem', { dica: 'Horizontal, com 2400 px ou mais de largura. Aparece limpa, sem véu.' }),
      t('titulo', 'Título', 160, { dica: 'Com duas frases, a segunda vira subtítulo' }),
      a('texto', 'Texto', 400, { dica: 'Não aparece no celular' }),
      t('nota', 'Nota sob os botões', 80),
    ],
    exemplo: { titulo: 'Uma casa pensada pra ser sua.', texto: 'Rigor técnico, sensibilidade artística e leitura de contexto.', nota: 'Resposta em até 1 dia útil.' },
    desenhar(d, ctx) {
      const u = urlImagem(d.imagem, ctx.api);
      return `<section class="lp-abertura">
        <div class="lp-moldura">
          <div class="lp-foto lp-abertura-foto${u ? '' : ' vazia'}">${u ? `<img src="${esc(u)}" alt="" fetchpriority="high" decoding="async">` : '<span data-estilo="apoio">Imagem</span>'}</div>
          <div class="lp-abertura-base">
            ${tituloAbertura(d.titulo)}
            <div>
              ${d.texto ? `<div class="lp-abertura-texto">${paras(d.texto)}</div>` : ''}
              ${botoes(ctx)}
              ${d.nota ? `<div class="lp-nota" data-estilo="apoio">${esc(d.nota)}</div>` : ''}
            </div>
          </div>
        </div>
      </section>`;
    },
  },
  {
    id: 'abertura-servicos', nome: 'Abertura com serviços', grupo: 'Topo', topo: true, unico: true,
    desc: 'Primeira tela da página inicial: o título e os cartões dos serviços no ar (vêm do Catálogo), com o nome dentro da imagem.',
    campos: [t('titulo', 'Título', 160)],
    exemplo: { titulo: 'Escolha o serviço certo pra você.' },
    desenhar(d) {
      return `<section class="lp-hub"><div class="lp-moldura">
        <h1 data-estilo="titulo-pagina">${linha(d.titulo)}</h1>
        <div class="lp-grade-servicos" data-grid-servicos></div>
      </div></section>`;
    },
  },
  {
    id: 'duas-colunas', nome: 'Duas colunas', grupo: 'Texto', cta: true,
    desc: 'Título largo e dois textos lado a lado, cada um com o seu subtítulo (ex.: residencial e comercial).',
    campos: [ROTULO, TITULO, lista('colunas', 'Colunas', [t('titulo', 'Subtítulo', 60), a('texto', 'Texto', 700)], { min: 2, max: 2, rotuloItem: 'Coluna' }), BOTOES],
    exemplo: { titulo: 'Um espaço que precisa de mudanças.', colunas: [{ titulo: 'Residencial', texto: 'Um apartamento recém-comprado, ainda vazio.' }, { titulo: 'Comercial', texto: 'Um espaço comercial recém-alugado.' }], botoes: true },
    desenhar(d, ctx) {
      return `<section><div class="lp-moldura">
        ${cabecalho(d)}
        <div class="lp-duas">${(d.colunas || []).map((c) => `<div class="lp-coluna"><h3 data-estilo="subtitulo">${esc(c.titulo)}</h3>${paras(c.texto)}</div>`).join('')}</div>
        ${d.botoes ? botoes(ctx, { classe: 'fim' }) : ''}
      </div></section>`;
    },
  },
  {
    id: 'antes-depois', nome: 'Antes e depois', grupo: 'Imagens', cta: true,
    desc: 'Pares de imagens lado a lado, com as legendas Antes e Depois e o nome do projeto em cima.',
    campos: [ROTULO, TITULO, TEXTO, lista('pares', 'Pares', [t('nome', 'Nome', 120), img('antes', 'Antes', 'paisagem'), img('depois', 'Depois', 'paisagem')], { max: 6, rotuloItem: 'Par' }), BOTOES],
    exemplo: { rotulo: 'Transformações', titulo: 'Transformações recentes', pares: [{ nome: 'Apartamento 2503' }], botoes: false },
    desenhar(d, ctx) {
      const lado = (im, nome, qual) => `<div>${imagemOu(im, ctx, `${nome}, ${qual}`, 'p169')}<div class="lp-etiqueta" data-estilo="apoio">${qual === 'antes' ? 'Antes' : 'Depois'}</div></div>`;
      return `<section><div class="lp-moldura">${cabecalho(d)}
        <div class="lp-comparacoes">${(d.pares || []).map((p) => `<div><h3 data-estilo="subtitulo">${esc(p.nome)}</h3><div class="lp-comparar">${lado(p.antes, p.nome, 'antes')}${lado(p.depois, p.nome, 'depois')}</div></div>`).join('')}</div>
        ${d.botoes ? botoes(ctx, { classe: 'fim' }) : ''}
      </div></section>`;
    },
  },
  {
    id: 'itens-numerados', nome: 'Itens numerados', grupo: 'Texto', cta: true,
    desc: 'Título, texto e de dois a seis itens numerados (I., II., III.…) em colunas. Serve ao diferencial e às etapas do serviço.',
    campos: [ROTULO, TITULO, TEXTO, lista('itens', 'Itens', [t('titulo', 'Título', 60), a('texto', 'Texto', 400)], { min: 1, max: 6, rotuloItem: 'Item', dica: 'A numeração é automática. Quatro itens ficam em quatro colunas; os outros casos, em três.' }), BOTOES],
    exemplo: { rotulo: 'Como trabalhamos', titulo: 'Do conceito à obra, em quatro passos.', itens: [{ titulo: 'Conceito', texto: 'Entendemos o terreno e o modo de viver.' }, { titulo: 'Projeto Legal', texto: 'Documentação para aprovação.' }, { titulo: 'Executivo', texto: 'Detalhamento completo.' }, { titulo: 'Acompanhamento', texto: 'Suporte durante a obra.' }], botoes: true },
    desenhar(d, ctx) {
      const itens = d.itens || [];
      return `<section><div class="lp-moldura">${cabecalho(d)}
        <div class="lp-numerados${itens.length === 4 ? ' c4' : ''}">${itens.map((it, i) => `<div class="lp-numerado"><span class="lp-num" data-estilo="titulo-secao">${ROMANOS[i] || i + 1}.</span><h3 data-estilo="subtitulo">${esc(it.titulo)}</h3>${paras(it.texto)}</div>`).join('')}</div>
        ${d.botoes ? botoes(ctx, { classe: 'fim' }) : ''}
      </div></section>`;
    },
  },
  {
    id: 'projetos', nome: 'Portfólio', grupo: 'Imagens', cta: true,
    desc: 'Grade de projetos em duas colunas: imagem, nome, lugar e área; etiqueta e síntese opcionais.',
    campos: [ROTULO, TITULO, TEXTO,
      lista('projetos', 'Projetos', [img('imagem', 'Imagem', 'paisagem'), t('nome', 'Nome', 120), t('local', 'Lugar', 60), t('area', 'Área', 30), t('tipo', 'Etiqueta', 30), a('sintese', 'Síntese', 300)], { max: 8, rotuloItem: 'Projeto' }),
      t('chamada', 'Texto do botão do formulário neste módulo', 40, { dica: 'Vazio = o texto da página' }), BOTOES],
    exemplo: { rotulo: 'Projetos', titulo: 'Projetos que já ganharam forma', projetos: [{ nome: 'Residência YVC', local: 'João Pessoa, PB', area: '480 m²' }, { nome: 'Residência FAF', local: 'Bananeiras, PB', area: '240 m²' }], botoes: true },
    desenhar(d, ctx) {
      return `<section id="projetos"><div class="lp-moldura">${cabecalho(d)}
        <div class="lp-projetos">${(d.projetos || []).map((p) => `<div class="lp-projeto">${imagemOu(p.imagem, ctx, p.nome, 'p32', p.nome)}
          <div class="lp-legenda"><h3 data-estilo="subtitulo">${esc(p.nome)}</h3><span data-estilo="apoio">${[p.tipo, p.local, p.area].filter(Boolean).map(esc).join(' · ')}</span>${p.sintese ? `<p>${esc(p.sintese)}</p>` : ''}</div></div>`).join('')}</div>
        ${d.botoes ? botoes(ctx, { classe: 'fim', texto: d.chamada }) : ''}
      </div></section>`;
    },
  },
  {
    id: 'escopo', nome: 'Itens inclusos', grupo: 'Texto', cta: true,
    desc: 'O que o cliente recebe: lista em duas colunas e uma imagem em faixa embaixo.',
    campos: [ROTULO, TITULO, TEXTO, { id: 'itens', tipo: 'textos', rotulo: 'Itens', max: 12, maxItem: 200 }, img('imagem', 'Imagem em faixa', 'faixa', { dica: 'Proporção 3:1' }), BOTOES],
    exemplo: { rotulo: 'Escopo', titulo: 'O que você recebe', itens: ['Projeto do conceito à execução', 'Acompanhamento da aprovação', 'Compatibilização com complementares', 'Suporte técnico até a entrega'], botoes: false },
    desenhar(d, ctx) {
      return `<section id="escopo"><div class="lp-moldura">${cabecalho(d)}
        <ul class="lp-escopo">${(d.itens || []).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${d.imagem || ctx.vazias ? imagemOu(d.imagem, ctx, 'Imagem em faixa', 'p31 lp-escopo-foto desenho') : ''}
        ${d.botoes ? botoes(ctx, { classe: 'fim' }) : ''}
      </div></section>`;
    },
  },
  {
    id: 'texto-imagens', nome: 'Texto e duas imagens', grupo: 'Imagens', cta: true,
    desc: 'Texto à esquerda e duas imagens verticais com legenda à direita (ex.: acompanhamento de obra).',
    campos: [ROTULO, TITULO, TEXTO, lista('imagens', 'Imagens', [img('imagem', 'Imagem', 'retrato'), t('legenda', 'Legenda', 120)], { min: 1, max: 2, rotuloItem: 'Imagem' }), BOTOES],
    exemplo: { rotulo: 'Do papel à obra', titulo: 'Acompanhamos até o último detalhe', imagens: [{ legenda: 'Visita técnica' }, { legenda: 'Obra em execução' }], botoes: false },
    desenhar(d, ctx) {
      return `<section><div class="lp-moldura lp-lado-a-lado">
        <div>${cabecalho(d, { empilhado: true })}${d.botoes ? botoes(ctx, { classe: 'fim-esq' }) : ''}</div>
        <div class="lp-duas-fotos">${(d.imagens || []).map((x) => `<div>${imagemOu(x.imagem, ctx, x.legenda || 'Imagem', 'p34', x.legenda)}<div class="lp-legenda-fina" data-estilo="apoio">${esc(x.legenda)}</div></div>`).join('')}</div>
      </div></section>`;
    },
  },
  {
    id: 'perguntas', nome: 'Perguntas frequentes', grupo: 'Texto',
    desc: 'Título à esquerda e perguntas que abrem e fecham à direita. Cada resposta pode levar um botão para outra página. Vai também para o Google como FAQ.',
    campos: [ROTULO, TITULO, TEXTO, lista('perguntas', 'Perguntas', [t('pergunta', 'Pergunta', 200), a('resposta', 'Resposta', 1200), { id: 'link', tipo: 'link', rotulo: 'Link do botão (opcional)' }, t('botao', 'Texto do botão (opcional)', 40)], { max: 15, rotuloItem: 'Pergunta' })],
    exemplo: { rotulo: 'Dúvidas frequentes', titulo: 'Perguntas antes de começar', perguntas: [{ pergunta: 'Quanto custa um projeto?', resposta: 'Fazemos um orçamento a partir de uma conversa inicial.' }, { pergunta: 'Vocês atendem em outras cidades?', resposta: 'Sim, em todo o Brasil.' }] },
    desenhar(d) {
      return `<section><div class="lp-moldura lp-lado-a-lado">${cabecalho(d, { empilhado: true }) || '<div></div>'}
        <div class="lp-perguntas" style="margin-top:0">${(d.perguntas || []).map((q, i) => `<details class="lp-pergunta"${i === 0 ? ' open' : ''}><summary data-estilo="subtitulo">${esc(q.pergunta)}<i class="lp-mais" aria-hidden="true"></i></summary>
          <div class="lp-resposta">${paras(q.resposta)}${q.link && q.botao ? `<a href="${esc(q.link)}" class="lp-botao principal" data-estilo="botao">${esc(q.botao)} ${SETA}</a>` : ''}</div></details>`).join('')}</div>
      </div></section>`;
    },
  },
  {
    id: 'autoria', nome: 'Autoria', grupo: 'Esquema secundário', escuro: true,
    desc: 'No esquema secundário: foto quadrada à esquerda, quem conduz os projetos à direita.',
    campos: [img('imagem', 'Foto', 'quadrada'), ROTULO, TITULO, a('texto', 'Texto', 1800), t('nomes', 'Nomes', 120, { dica: 'Linha em maiúsculas sob o texto' })],
    exemplo: { rotulo: 'Autoria', titulo: 'Os Arquitetos', texto: 'Cid Clementino e Nathalia Linhares conduzem pessoalmente cada projeto.', nomes: 'CID CLEMENTINO · NATHALIA LINHARES' },
    desenhar(d, ctx) {
      return `<section id="equipe"><div class="lp-moldura lp-lado-a-lado">
        <div class="lp-autoria-foto">${imagemOu(d.imagem, ctx, d.nomes || 'Foto', 'p11', d.nomes)}</div>
        <div>${cabecalho(d, { empilhado: true })}${d.nomes ? `<div class="lp-nomes" data-estilo="rotulo">${esc(d.nomes)}</div>` : ''}</div>
      </div></section>`;
    },
  },
  {
    id: 'numeros', nome: 'Números', grupo: 'Esquema secundário', escuro: true,
    desc: 'No esquema secundário: até quatro números grandes e a legenda de cada um.',
    campos: [lista('itens', 'Números', [t('valor', 'Número', 24), t('legenda', 'Legenda', 60)], { min: 1, max: 4, rotuloItem: 'Número' })],
    exemplo: { itens: [{ valor: '+100.000 m²', legenda: 'de arquitetura projetada' }, { valor: '+50 projetos', legenda: 'entregues' }, { valor: '5 anos', legenda: 'de atuação contínua' }] },
    desenhar(d) {
      const itens = d.itens || [];
      return `<section><div class="lp-moldura"><div class="lp-numeros" style="--n:${Math.max(1, itens.length)}">${itens.map((x) => `<div class="lp-numero"><b data-estilo="titulo-secao" style="display:block">${numero(x.valor)}</b><span>${esc(x.legenda)}</span></div>`).join('')}</div></div></section>`;
    },
  },
  {
    id: 'chamada-final', nome: 'Chamada final', grupo: 'Esquema secundário', escuro: true,
    desc: 'No esquema secundário: rótulo, título, texto e os botões de contato.',
    campos: [ROTULO, TITULO, TEXTO, t('chamada', 'Texto do botão principal', 40, { dica: 'Vazio = o texto da página' })],
    exemplo: { rotulo: 'Comece agora', titulo: 'Vamos começar seu projeto?', texto: 'Preencha o formulário e retornaremos em até 1 dia útil.' },
    desenhar(d, ctx) {
      return `<section id="contato" class="lp-final"><div class="lp-moldura">${cabecalho(d, { empilhado: true })}${botoes(ctx, { texto: d.chamada, classe: 'fim-esq' })}</div></section>`;
    },
  },
];

export const tipoDe = (id) => TIPOS.find((x) => x.id === id);
export const GRUPOS = ['Topo', 'Texto', 'Imagens', 'Esquema secundário'];

// página nova: os blocos escolhidos, com os campos vazios (botões ligados onde o tipo os oferece)
export function vazioDe(tipo) {
  const dados = {};
  for (const c of tipo.campos) {
    if (c.tipo === 'lista') dados[c.id] = Array.from({ length: c.min || 1 }, () => Object.fromEntries(c.campos.map((s) => [s.id, s.tipo === 'imagem' ? null : ''])));
    else if (c.tipo === 'textos') dados[c.id] = [''];
    else if (c.tipo === 'chave') dados[c.id] = true;
    else if (c.tipo === 'imagem') dados[c.id] = null;
    else dados[c.id] = '';
  }
  return dados;
}
export const novoBloco = (tipoId) => ({ uid: uid(), tipo: tipoId, dados: vazioDe(tipoDe(tipoId)) });

// ---------------------------------------------------------------- limpeza (painel e API usam a mesma)

const curto = (s, n) => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').slice(0, n) : '');
export function limparLink(s) {
  const l = curto(s, 500).trim();
  if (!l) return '';
  if (l.startsWith('/') && !l.startsWith('//')) return l;
  if (/^#[\w-]*$/.test(l)) return l;
  try { const u = new URL(l); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch { return ''; }
}
export function limparImagem(im) {
  if (!im || typeof im !== 'object') return null;
  if (typeof im.ref === 'string' && /^[a-z0-9][a-z0-9_-]{3,80}$/i.test(im.ref)) {
    return { ref: im.ref, w: Number.isFinite(im.w) ? Math.round(im.w) : 0, h: Number.isFinite(im.h) ? Math.round(im.h) : 0 };
  }
  if (typeof im.caminho === 'string' && /^\/[\p{L}\p{N}/_. -]+\.(jpe?g|png|webp)$/iu.test(im.caminho) && !im.caminho.includes('..')) return { caminho: im.caminho };
  return null;
}
function limparCampo(c, v) {
  switch (c.tipo) {
    case 'texto': return curto(v, c.max || 200).replace(/\n/g, ' ');
    case 'area': return curto(v, c.max || 2000);
    case 'link': return limparLink(v);
    case 'imagem': return limparImagem(v);
    case 'chave': return v === true;
    case 'escolha': return c.opcoes.some((o) => o[0] === v) ? v : c.opcoes[0][0];
    case 'textos': return (Array.isArray(v) ? v : []).slice(0, c.max || 20).map((x) => curto(x, c.maxItem || 200).replace(/\n/g, ' '));
    case 'lista': return (Array.isArray(v) ? v : []).slice(0, c.max || 20)
      .map((it) => Object.fromEntries(c.campos.map((s) => [s.id, limparCampo(s, it && typeof it === 'object' ? it[s.id] : undefined)])));
    default: return null;
  }
}
export const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export const RESERVADOS = new Set(['painel', 'assets', 'images', 'img', 'api', 'lp', 'formulario-residencial', 'formulario-interiores']);

export function limparPagina(p) {
  p = p && typeof p === 'object' ? p : {};
  const pg = {};
  for (const c of CAMPOS_PAGINA) pg[c.id] = limparCampo(c, p[c.id]);
  pg.slug = String(pg.slug || '').toLowerCase();
  if (p.whatsapp === undefined) pg.whatsapp = true;
  const vistos = new Set();
  pg.blocos = (Array.isArray(p.blocos) ? p.blocos : []).slice(0, 30).map((b) => {
    const tipo = b && tipoDe(b.tipo);
    if (!tipo) return null;
    let id = typeof b.uid === 'string' && /^[a-z0-9]{4,12}$/.test(b.uid) ? b.uid : uid();
    while (vistos.has(id)) id = uid();
    vistos.add(id);
    const d = b.dados && typeof b.dados === 'object' ? b.dados : {};
    return { uid: id, tipo: tipo.id, dados: Object.fromEntries(tipo.campos.map((c) => [c.id, limparCampo(c, d[c.id])])) };
  }).filter(Boolean);
  return pg;
}

// ---------------------------------------------------------------- desenho da página inteira

// Cartão de serviço da página inicial (o site, a prévia e as miniaturas do painel usam o mesmo)
export const cartaoServico = (p, imagem, alvo = '') => `<a href="${esc(p.link)}" class="lp-servico${imagem ? '' : ' sem-imagem'}"${alvo}>
  <div class="lp-servico-fundo"${imagem ? ` style="background-image:url('${esc(imagem)}')"` : ''}></div>
  <div class="lp-servico-txt"><h3 data-estilo="titulo-secao">${esc(p.titulo)}</h3>${p.texto ? `<p>${esc(p.texto)}</p>` : ''}<span class="lp-servico-cta" data-estilo="botao">${esc(p.chamada)} ${SETA}</span></div></a>`;

// barra: só o logo principal (o do Arquitetos, quando existir; até lá, o do Estúdio)
const barra = () => `<header class="lp-barra"><a class="lp-marca" href="/" aria-label="Odisse, início">${pecaDaMarca('logo', 'lp-logo')}</a></header>`;

// rodapé: a assinatura vertical e os contatos, tudo da marca
const rodape = () => `<footer class="lp-rodape" data-esquema="${marca.secundario}"><div class="lp-moldura">
  <div class="lp-rodape__topo"><a href="https://www.odisse.com.br/" aria-label="odisse.com.br">${pecaDaMarca('assinatura', 'lp-assinatura', esc(marca.nome))}</a>
    <dl class="lp-rodape__ficha">
      <div><dt data-estilo="apoio">Contato</dt><dd><a href="mailto:${esc(marca.email)}">${esc(marca.email)}</a>${marca.whatsapp ? `<a href="${esc(marca.whatsapp)}" target="_blank" rel="noopener">${esc(marca.telefone)}</a>` : esc(marca.telefone)}</dd></div>
      <div><dt data-estilo="apoio">Endereço</dt><dd>${marca.endereco.map(esc).join('<br>')}</dd></div>
      <div><dt data-estilo="apoio">Redes sociais</dt><dd>${marca.redes.map(([nome, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(nome)}</a>`).join('')}</dd></div>
    </dl></div>
  <p class="lp-rodape__creditos" data-estilo="apoio"><span>Atendimento em todo o Brasil</span><a href="https://www.odisse.com.br/">odisse.com.br</a><a href="https://www.odisse.com.br/privacidade">Privacidade</a></p>
</div></footer>`;

const flutuante = () => (marca.whatsapp ? `<a href="${esc(marca.whatsapp)}" class="lp-flutuante" data-estilo="botao" target="_blank" rel="noopener">${ZAP}<span>Falar no WhatsApp</span></a>` : '');

// tudo sai dentro do esquema principal do Arquitetos
const corpo = (html) => `<div class="lp-corpo" data-esquema="${marca.principal}" data-estilo="corpo">${html}</div>`;
// primeira tela: a barra e o módulo de topo; a Abertura vai no esquema secundário, com a barra junto
const tela = (tipo, html) => `<div class="lp-tela"${tipo.id === 'abertura' ? ` data-esquema="${marca.secundario}"` : ''}>${barra()}${html}</div>`;
const faixa = (html) => `<div class="lp-faixa" data-esquema="${marca.secundario}">${html}</div>`;

// um módulo só (Biblioteca de módulos, miniaturas do painel)
export function desenharBloco(bloco, ctx) {
  const tipo = tipoDe(bloco.tipo);
  if (!tipo) return '';
  const html = tipo.desenhar(bloco.dados || {}, ctx);
  if (tipo.topo) return corpo(tela(tipo, html));
  return corpo(tipo.escuro ? faixa(html) : html);
}

// página inteira: barra + topo (primeira tela), módulos, os do esquema secundário juntos numa faixa só, rodapé
export function desenharPagina(pagina, { api = '', vazias = false } = {}) {
  const ctx = { pagina, api, vazias };
  const blocos = (pagina.blocos || []).filter((b) => tipoDe(b.tipo));
  const topo = blocos[0] && tipoDe(blocos[0].tipo).topo ? blocos.shift() : null;
  let html = topo ? tela(tipoDe(topo.tipo), tipoDe(topo.tipo).desenhar(topo.dados, ctx)) : barra();
  let juntos = ''; // módulos seguidos do esquema secundário
  const fechar = () => { if (juntos) html += faixa(juntos); juntos = ''; };
  for (const b of blocos) {
    const tipo = tipoDe(b.tipo);
    if (tipo.topo) continue; // só o primeiro módulo pode ser de topo
    if (tipo.escuro) juntos += tipo.desenhar(b.dados, ctx);
    else { fechar(); html += tipo.desenhar(b.dados, ctx); }
  }
  fechar();
  return corpo(html + rodape() + flutuante());
}

// FAQ para o Google (schema.org), a partir dos blocos de perguntas
export function faqLd(pagina) {
  const qs = (pagina.blocos || []).filter((b) => b.tipo === 'perguntas').flatMap((b) => b.dados.perguntas || []).filter((q) => q.pergunta && q.resposta);
  if (!qs.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map((q) => ({ '@type': 'Question', name: q.pergunta, acceptedAnswer: { '@type': 'Answer', text: q.resposta } })) };
}

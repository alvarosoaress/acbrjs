/**
 * Desenho do DAMDFE do MDF-e (retrato A4, os 4 modais), porte do TfrlDAMDFeRLRetrato do ACBr (Fortes).
 * Só desenha: os dados chegam formatados de damdfe.ts. Coordenadas em px do .dfm, relativas à banda.
 */
import {
  ALTURA_CABECALHO, ALTURA_OBSERVACAO, ALTURA_RODO, ALTURA_TITULOS, ALTURA_TOTAIS, LINHA, MARGEM_PAGINA,
  type DadosDAMDFE, type Documento,
} from './damdfe.ts';
import {
  HELVETICA, LARGURA_BANDA, MM, banda, bloco, codigoBarras, fonte, pt, qrCode, quebrarTexto, texto,
  type Elemento, type Estilo, type No,
} from '../comum/pdf.ts';

export const MARGEM_ESQUERDA = 6 * MM;
export const MARGEM_DIREITA = 595.28 - MARGEM_ESQUERDA - pt(LARGURA_BANDA);
const CINZA = '#808080';
const AZUL = '#A6CAF0'; // clSkyBlue
const CLARO = '#E3E3E3'; // cl3DLight

// Tudo é Arial no .dfm: Helvetica no PDF (mesma métrica).
const t = (x: number, y: number, largura: number | null, conteudo: string | string[], altura = 9, estilo: Estilo = {}) =>
  texto(x, y, largura, conteudo, { altura, fonte: HELVETICA, ...estilo });
const negrito = { negrito: true };

/** TRLMemo de altura fixa: só as linhas que cabem (13 px cada), uma por elemento. */
const memo = (x: number, y: number, largura: number, linhas: string[], altura: number, altMemo = 52): Elemento[] =>
  linhas.slice(0, Math.floor(altMemo / LINHA)).map((l, i) => t(x, y + i * LINHA, largura, l, altura));

/** TRLDraw dkLine (Pen.Width 2, clSilver): traço horizontal no meio da caixa de 9 px. */
const traco = (x: number, y: number, largura: number, espessura = 2): No => ({
  type: 'line', x1: pt(x), y1: pt(y + 4), x2: pt(x + largura), y2: pt(y + 4), lineWidth: pt(espessura), lineColor: '#C0C0C0',
});

function elementoLogo(logo: NonNullable<DadosDAMDFE['emitente']['logo']>): Elemento {
  // TRLImage Center e Scaled em [8,9,121,87].
  const fator = Math.min(121 / logo.largura, 87 / logo.altura);
  const largura = logo.largura * fator;
  const altura = logo.altura * fator;
  return { x: 8 + (121 - largura) / 2, y: 9 + (87 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

// rlb_1_DadosManifesto (187 px). Sem borda; as faixas azuis do RLPanel6 (y 147) levam os campos.
function cabecalho(d: DadosDAMDFE): No {
  const { emitente, ide } = d;
  const faixa = (x: number, largura: number) => bloco(x, 149, largura, 35, AZUL);
  const valor = (x: number, largura: number, v: string, alinhamento: 'left' | 'center' = 'left') =>
    t(x, 162, largura, v, 11, { negrito: true, alinhamento });
  const vetores: No[] = [
    faixa(3, 202), faixa(209, 48), faixa(261, 131), faixa(396, 69), faixa(469, 68),
  ];
  if (d.qrCode) vetores.push(...qrCode(574, 12, 162, 136, d.qrCode));
  return banda(ALTURA_CABECALHO, {
    bordas: null,
    vetores,
    elementos: [
      emitente.logo ? elementoLogo(emitente.logo) : null,
      t(134, 11, 431, emitente.nome, 13, { negrito: true, quebra: true }),
      t(134, 35, 433, emitente.linhas, 8, { quebra: true }),
      t(4, 127, 73, 'DAMDFE', 16, negrito),
      t(83, 128, 486, 'Documento Auxiliar de Manifesto Eletrônico de Documentos Fiscais', 12),
      t(20, 151, null, 'MODELO', 8), valor(20, 30, ide.modelo),
      t(69, 151, null, 'SÉRIE', 8), valor(69, 20, ide.serie),
      t(110, 151, 70, 'NÚMERO', 8), valor(110, 88, ide.numero),
      // O número da folha sai no rodapé: só ali o pdfmake sabe o total.
      t(217, 151, 32, 'FOLHA', 8),
      t(273, 151, 104, 'DATA E HORA DE EMISSÃO', 8, { alinhamento: 'center' }), valor(274, 104, ide.emissao, 'center'),
      t(405, 150, null, 'UF Carrega', 8), valor(405, 34, ide.ufCarrega, 'center'),
      t(476, 150, null, 'UF Descar.', 8), valor(476, 34, ide.ufDescarrega, 'center'),
    ],
  });
}

// rlb_2 (128 px): totais, código de barras da chave, protocolo e consulta.
function totais(d: DadosDAMDFE): No {
  const { ide, totais: q, protocolo } = d;
  const vetores: No[] = [
    bloco(4, 20, 99, 30, CLARO), bloco(106, 20, 96, 30, CLARO), bloco(205, 20, 122, 30, CLARO),
    ...codigoBarras(333, 17, 399, 54, ide.chaveNumerica),
  ];
  if (protocolo.contingencia) vetores.unshift(bloco(2, 74, 326, 34));
  return banda(ALTURA_TOTAIS, {
    bordas: null,
    vetores,
    elementos: [
      t(1, 3, 326, ide.modal, 11, { negrito: true, alinhamento: 'center' }),
      t(7, 22, 78, 'QTDE CT-e'), t(7, 35, 78, q.qCTe, 9, negrito),
      t(111, 22, 74, q.rotuloNFe), t(111, 35, 74, q.qNFe, 9, negrito),
      t(206, 22, 79, q.rotuloPeso), t(206, 35, 88, q.peso, 9, negrito),
      t(332, 1, 100, 'Controle do Fisco', 11, negrito),
      t(333, 76, 97, 'Chave de acesso', 11, negrito),
      t(333, 91, 350, ide.chave, 11, negrito),
      t(4, 58, 180, 'Protocolo de autorização de uso', 11, negrito),
      t(3, 75, 323, protocolo.texto, 11, { negrito: true, quebra: protocolo.contingencia, ...(protocolo.contingencia ? { cor: '#F0F0F0' } : {}) }),
      t(330, 112, 59, 'Consulte em:'),
      t(394, 112, 249, 'https://dfe-portal.sefazvirtual.rs.gov.br/MDFe/consulta', 9, negrito),
    ],
  });
}

// rlb_2_Rodo (208 px): o RLPanel7 começa em y 8.
function rodoviario(d: DadosDAMDFE): No {
  const r = d.rodo;
  const seguro = `Responsável pelo Seguro - `;
  return banda(ALTURA_RODO, {
    bordas: null,
    vetores: [traco(0, 43, 316), traco(325, 43, 410), traco(0, 144, 316), traco(326, 144, 410)],
    elementos: [
      t(3, 12, 44, 'Veículo', 11, negrito), t(331, 12, 55, 'Condutor', 11, negrito),
      t(4, 32, 29, 'Placa', 11), t(168, 32, 37, 'RNTRC', 11), t(331, 32, 22, 'CPF', 11), t(425, 32, 30, 'Nome', 11),
      ...memo(4, 53, 151, r.placas, 9), ...memo(168, 52, 141, r.rntrc, 9),
      ...memo(330, 53, 85, r.cpf, 9), ...memo(425, 53, 310, r.condutores, 9),
      t(4, 114, 74, 'Vale Pedágio', 11, negrito),
      t(4, 133, 89, 'Responsável CNPJ', 9, negrito), t(98, 133, 84, 'Fornecedor CNPJ', 9, negrito), t(196, 133, 77, 'N. Comprovante', 9, negrito),
      ...memo(4, 152, 86, r.vale.map((v) => v.responsavel), 8), ...memo(100, 152, 86, r.vale.map((v) => v.fornecedor), 8),
      ...memo(196, 152, 114, r.vale.map((v) => v.comprovante), 8),
      t(327, 114, 154, seguro, 11, negrito), t(489, 114, 52, r.respSeguro, 11, negrito),
      t(327, 133, 99, 'Nome da Seguradora', 9, negrito), t(547, 133, 87, 'Número da Apólice', 9, negrito),
      ...memo(328, 152, 178, r.seguradoras, 8), ...memo(547, 152, 174, r.apolices, 8),
    ],
  });
}

// rlb_3_Aereo (54 px) e rlb_5_Ferrov (60 px): o Fortes não põe nenhum campo, só o espaço abaixo do título do modal.
const emBranco = (altura: number): No => banda(altura, { bordas: null });

// rlb_4_Aquav (121 px). Os memos têm 62 px: 4 linhas de 13 px, o resto é cortado.
function aquaviario(d: DadosDAMDFE): No {
  const m = d.modal;
  const colunas = (x: number, largura: number, itens: { codigo: string; nome: string }[], campo: 'codigo' | 'nome') =>
    memo(x, 45, largura, itens.map((i) => i[campo]), 9, 62);
  return banda(m.altura, {
    bordas: null,
    vetores: [traco(0, 38, 369), traco(377, 38, 362)],
    elementos: [
      t(3, 3, 127, 'Código da Embarcação', 11, negrito), t(132, 2, 85, m.embarcacao?.codigo ?? '', 11, negrito),
      t(379, 3, 120, 'Nome da Embarcação', 11, negrito), t(505, 2, 232, m.embarcacao?.nome ?? '', 11, negrito),
      t(2, 24, 36, 'Código', 11), t(70, 24, 174, 'Nome do Terminal de Carregamento', 11),
      t(379, 24, 36, 'Código', 11), t(451, 24, 192, 'Nome do Terminal de Descarregamento', 11),
      ...colunas(3, 59, m.carregamento ?? [], 'codigo'), ...colunas(70, 291, m.carregamento ?? [], 'nome'),
      ...colunas(377, 59, m.descarregamento ?? [], 'codigo'), ...colunas(449, 284, m.descarregamento ?? [], 'nome'),
    ],
  });
}

/** A banda do modal: a do rodoviário só na 1ª página; as outras repetem em toda página. */
const bandaModal = (d: DadosDAMDFE): No =>
  d.modal.tipo === '1' ? rodoviario(d) : d.modal.tipo === '3' ? aquaviario(d) : emBranco(d.modal.altura);

// rlb_7_Documentos_Titulos (46 px).
const titulos = (): No => banda(ALTURA_TITULOS, {
  bordas: null,
  vetores: [{ ...traco(0, 36, 367, 1) }, { ...traco(375, 36, 364, 1) }],
  elementos: [
    t(252, 4, 248, 'Relação dos Documentos Fiscais Eletrônicos', 11, { negrito: true, alinhamento: 'center' }),
    ...[[5, 'Tp. Doc.'], [88, 'CNPJ/CPF Emitente'], [192, 'Série/Nro. Documento'], [381, 'Tp Doc.'], [464, 'CNPJ/CPF Emitente'], [567, 'Série/Nro. Documento']]
      .map(([x, c]) => t(x as number, 22, null, c as string, 11)),
  ],
});

/** Linhas do memo: dois documentos por linha, o do índice par à esquerda, e uma linha em branco no fim. */
function linhasDoMunicipio(docs: Documento[]): string[] {
  const linhas: string[] = [];
  for (let i = 0; i < docs.length; i += 2) linhas.push(`${docs[i]!.texto}         ${docs[i + 1]?.texto ?? ''}`);
  return [...linhas, ' '];
}

// subItens: um bloco por município (14 px de topo, o memo e a linha em branco).
function documentos(pagina: Documento[]): No {
  const grupos = new Map<number, Documento[]>();
  for (const doc of pagina) grupos.set(doc.municipio, [...(grupos.get(doc.municipio) ?? []), doc]);
  const elementos: Elemento[] = [];
  let y = 0;
  for (const docs of grupos.values()) {
    const linhas = linhasDoMunicipio(docs);
    linhas.forEach((l, i) => elementos.push(t(0, y + 14 + i * LINHA, LARGURA_BANDA, l, 11)));
    y += 14 + linhas.length * LINHA;
  }
  return banda(Math.max(y, 1), { bordas: null, elementos });
}

// rlb_6_Observacao (152 px), no pé da 1ª página (btFooter).
function observacao(d: DadosDAMDFE): No {
  const { msg1, msg2 } = d.mensagens;
  // Memo de 108 px sem autoajuste: o que passa de 8 linhas é cortado.
  const linhas = quebrarTexto(d.observacao.join('\n'), 730, 11, 'Helvetica').slice(0, Math.floor(108 / LINHA));
  return banda(ALTURA_OBSERVACAO, {
    bordas: null,
    vetores: [traco(0, 16, 742)],
    elementos: [
      // As tarjas vão antes do texto, que fica legível por cima do cinza.
      msg1 ? t(14, 38, 718, msg1, 27, { negrito: true, alinhamento: 'center', cor: CINZA }) : null,
      ...(msg2 ? tarja2(msg2) : []),
      t(4, 4, 68, 'Observação', 11, negrito),
      ...linhas.map((l, i) => t(1, 25 + i * LINHA, 734, l, 11)),
      t(1, 139, 340, d.impressao, 8),
      t(352, 139, 387, d.sistema, 8, { alinhamento: 'right' }),
    ],
  });
}

/**
 * rllMsg2: centralizada na caixa da msg1 (x 14, 718 px), de y 75 até a linha da data (y 139). Um texto longo
 * (o xMotivo da rejeição chega a 255 caracteres) quebra e a letra diminui de 27 px até caber.
 */
function tarja2(msg: string): Elemento[] {
  const altura = 139 - 75 - 8;
  let tamanho = 27;
  let linhas = quebrarTexto(msg, 718 * 0.9, tamanho, 'Helvetica');
  while (tamanho > 6 && linhas.length * tamanho * 1.2 > altura) linhas = quebrarTexto(msg, 718 * 0.9, --tamanho, 'Helvetica');
  // Uma linha por elemento: o rodapé do pdfmake não aceita texto que quebre por conta própria.
  return linhas.map((l, i) => t(14, 75 + i * tamanho * 1.2, 718, l, tamanho, { negrito: true, alinhamento: 'center', cor: CINZA }));
}

/**
 * docDefinition do pdfmake. A 1ª página leva tudo; cada continuação repete o cabeçalho (rlb_1) e os títulos
 * dos documentos. O FOLHA n/total e a observação (só na 1ª) saem no rodapé, que é onde o pdfmake sabe o total.
 */
export function documentoDAMDFE(dados: DadosDAMDFE): No {
  const [primeira, ...continuacoes] = dados.documentos;
  const content: No[] = [cabecalho(dados), totais(dados), bandaModal(dados), titulos(), documentos(primeira ?? [])];
  const repetida = dados.modal.tipo === '1' ? [] : [bandaModal(dados)];
  for (const pagina of continuacoes) content.push({ stack: [cabecalho(dados), ...repetida, titulos(), documentos(pagina)], pageBreak: 'before' });

  const margemSuperior = MARGEM_PAGINA;
  const rodape = (pagina: number, total: number, tamanho: { height: number }) => {
    const origem = tamanho.height - margemSuperior; // o pdfmake mede o rodapé a partir daqui
    const folha = {
      columns: [{ width: pt(32), text: `${String(pagina).padStart(2, '0')}/${String(total).padStart(2, '0')}`, font: HELVETICA, fontSize: fonte(11), bold: true }],
      absolutePosition: { x: MARGEM_ESQUERDA + pt(217), y: margemSuperior + pt(162) - origem },
    };
    const stack: No[] = [folha];
    if (pagina === 1) stack.push({ ...observacao(dados), absolutePosition: { x: MARGEM_ESQUERDA, y: -pt(ALTURA_OBSERVACAO) } });
    return { stack };
  };

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM_ESQUERDA, margemSuperior, MARGEM_DIREITA, margemSuperior],
    info: { title: `DAMDFE - Manifesto nº ${dados.ide.numero}`, keywords: `Número:${dados.ide.numero}; Data de emissão: ${dados.ide.emissao}` },
    defaultStyle: { font: HELVETICA, fontSize: fonte(9) },
    content,
    footer: rodape,
  };
}

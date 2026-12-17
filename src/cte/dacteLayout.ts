/**
 * Desenho do DACTE do CT-e modelo 57 (retrato A4), porte do TfrmDACTeRLRetrato do ACBr (Fortes).
 * Só desenha: os dados chegam formatados de dacte.ts; as bandas comuns com o OS vêm de dacteBase.ts.
 */
import type { DadosDACTE57 } from './dacte.ts';
import {
  ALTURA_DIVISAO, ALTURA_RECIBO, DECLARACAO_RECIBO, MARGEM_SUPERIOR, bandaCabecalho, bandaComplemento, bandaObservacoes,
  bandaRecibo, bandaSistema, bandaUsoExclusivo, bandaValores, documentoBase, rodapeFolha,
} from './dacteBase.ts';
import { banda, horizontal, pt, rotulo, texto, vertical, type No } from '../comum/pdf.ts';

const TITULO = { sigla: 'DACTE', descricao: 'Documento Auxiliar do Conhecimento de Transporte Eletrônico' };
// Linha dos memos do .dfm: 12 px por linha (rlDocOrig, rlmQtdUnidMedida). Uma linha por elemento,
// sem quebra: a altura de linha do pdfmake depende da fonte e não fecharia os 12 px.
const LINHA = 12;
const memo = (x: number, y: number, largura: number, linhas: string[], alinhamento: 'left' | 'center' | 'right' = 'left') =>
  linhas.map((l, i) => texto(x, y + i * LINHA, largura, l, { alinhamento }));

// cabecalhoVersao30: indicador e informações do CT-e globalizado no canto de baixo do cabeçalho.
const globalizado = ({ globalizado: g }: DadosDACTE57) => ({
  vetores: [vertical(176, 154, 184)],
  elementos: [
    rotulo(4, 156, 'INDICADOR DO CT-E GLOBALIZADO'), texto(4, 166, 170, g.indicador),
    rotulo(178, 156, 'INFORMAÇÕES DO CT-E GLOBALIZADO'), texto(178, 166, 134, g.informacoes),
  ],
});

const cabecalho = (dados: DadosDACTE57) => bandaCabecalho(dados, TITULO, globalizado(dados));

type Participante = DadosDACTE57['remetente'];

// Bloco de participante do rlb_03 (remetente, destinatário, expedidor, recebedor): a coluna da
// esquerda começa em x 4 (valores em 48); a da direita em 374 (valores em 424/432).
function participante(titulo: string, p: Participante, x: number, y: number, xValor: number, largura: number, xCep = x + 279) {
  const direita = x > 300;
  return [
    rotulo(x, y, titulo), texto(xValor, y, largura, p.nome),
    rotulo(x, y + 8, 'ENDEREÇO'), texto(xValor, y + 8, largura, p.endereco1), texto(xValor, y + 16, largura, p.endereco2),
    rotulo(x, y + 24, 'MUNICÍPIO'), texto(xValor, y + 24, direita ? 226 : 234, p.municipio),
    rotulo(direita ? xCep : x + 280, y + 24, 'CEP'), texto(direita ? xCep + 17 : x + 297, y + 24, 64, p.cep),
    rotulo(x, y + 33, 'CNPJ/CPF'), texto(xValor, y + 33, 121, p.documento),
    rotulo(direita ? x + 177 : x + 170, y + 33, 'INSCRIÇÃO ESTADUAL'), texto(direita ? x + 258 : x + 252, y + 33, 102, p.ie),
    rotulo(x, y + 42, 'PAÍS'), texto(xValor, y + 42, 203, p.pais),
    rotulo(direita ? x + 266 : x + 258, y + 42, 'FONE'), texto(direita ? x + 290 : x + 284, y + 42, 70, p.fone),
  ];
}

// rlb_03_DadosDACTe: natureza, origem, destino, os participantes e o tomador.
function bandaDados(d: DadosDACTE57): No {
  const t = d.tomador;
  return banda(202, {
    vetores: [horizontal(26), horizontal(51), horizontal(109), horizontal(167), vertical(370, 26, 167)],
    elementos: [
      rotulo(4, 2, 'CFOP - NATUREZA DA OPERAÇÃO'), texto(4, 11, 733, d.natureza, { altura: 11 }),
      rotulo(4, 28, 'ORIGEM DA PRESTAÇÃO'), texto(4, 36, 360, d.origem, { altura: 11 }),
      rotulo(374, 28, 'DESTINO DA PRESTAÇÃO'), texto(374, 36, 360, d.destino, { altura: 11 }),
      ...participante('REMETENTE', d.remetente, 4, 54, 48, 318),
      ...participante('DESTINATÁRIO', d.destinatario, 374, 54, 432, 303, 660),
      ...participante('EXPEDIDOR', d.expedidor, 4, 111, 48, 318),
      ...participante('RECEBEDOR', d.recebedor, 374, 111, 424, 310),

      rotulo(4, 170, 'TOMADOR DO SERVIÇO'), texto(88, 169, 280, t.nome),
      rotulo(374, 170, 'MUNICÍPIO'), texto(416, 169, 233, t.municipio),
      rotulo(653, 170, 'CEP'), texto(670, 169, 64, t.cep),
      rotulo(4, 178, 'ENDEREÇO'), texto(48, 177, 445, t.endereco),
      rotulo(500, 178, 'PAÍS'), texto(520, 177, 214, t.pais),
      rotulo(4, 187, 'CNPJ/CPF'), texto(41, 187, 130, t.documento),
      rotulo(174, 187, 'INSCRIÇÃO ESTADUAL'), texto(256, 187, 111, t.ie),
      rotulo(374, 187, 'FONE'), texto(398, 187, 85, t.fone),
    ],
  });
}

// rlb_04_DadosNotaFiscal no arranjo do 3.00+ (dadosNotaFiscalVersao30): sem a seguradora, 5 colunas.
function bandaCarga(c: NonNullable<DadosDACTE57['carga']>): No {
  const q = c.quantidades;
  const linhas = Math.max(...Object.values(q).map((l) => l.length), 1);
  const altura = 38 + linhas * LINHA + 3 + 2; // memo a partir de y 38, + margem da base
  const colunas: [number, number, string, string[]][] = [
    [5, 100, 'PESO BRUTO (Kg)', q.pesoBruto],
    [118, 100, 'PESO BASE CÁLC. (Kg)', q.pesoBase],
    [232, 100, 'PESO AFERIDO (Kg)', q.pesoAferido],
    [341, 100, 'CUBAGEM (M3)', q.cubagem],
    [456, 280, 'QTDE. VOLUMES (Unid)', q.volumes],
  ];
  return banda(altura, {
    vetores: [vertical(283, 0, 26), vertical(540, 0, 26), horizontal(26), ...[112, 224, 336, 448].map((x) => vertical(x, 26, altura))],
    elementos: [
      rotulo(4, 3, 'PRODUTO PREDOMINANTE'), texto(4, 13, 275, c.produto),
      rotulo(286, 3, 'OUTRAS CARACTERÍSTICAS DA CARGA'), texto(287, 13, 249, c.outras),
      rotulo(546, 3, 'VALOR TOTAL DA MERCADORIA'), texto(549, 13, 185, c.valor, { negrito: true, alinhamento: 'right' }),
      ...colunas.flatMap(([x, largura, titulo, valores]) => [
        rotulo(x, 29, titulo, { largura, alinhamento: 'center' }),
        ...memo(x, 38, largura, valores, 'right'),
      ]),
    ],
  });
}

// rlb_07_HeaderItens: dois documentos por registro, um em cada coluna.
function bandaDocumentos(titulos: NonNullable<DadosDACTE57['documentos']>['titulos'], pagina: { coluna1: string[]; coluna2: string[] }): No {
  const linhas = Math.max(pagina.coluna1.length, pagina.coluna2.length);
  const altura = 27 + linhas * LINHA + 10;
  return banda(altura, {
    vetores: [horizontal(14), vertical(370, 14, altura)],
    elementos: [
      texto(6, 2, 732, 'DOCUMENTOS ORIGINÁRIOS', { alinhamento: 'center' }),
      rotulo(5, 17, 'TP DOC.'), rotulo(88, 17, titulos.cnpj), rotulo(174, 17, titulos.serie),
      rotulo(373, 17, 'TP DOC.'), rotulo(456, 17, titulos.cnpj), rotulo(542, 17, titulos.serie),
      ...memo(5, 27, 363, pagina.coluna1),
      ...memo(373, 27, 363, pagina.coluna2),
    ],
  });
}

// rlb_10_ModRodFracionado no arranjo do 3.00+ (modalRodoviarioVersao30): sem CIOT nem lotação.
function bandaModal(modal: NonNullable<DadosDACTE57['modal']>): No {
  return banda(44, {
    vetores: [horizontal(15), vertical(192, 15, 44), vertical(300, 15, 44)],
    elementos: [
      texto(6, 2, 732, 'DADOS ESPECÍFICOS DO MODAL RODOVIÁRIO', { alinhamento: 'center' }),
      rotulo(6, 17, 'RNTRC DA EMPRESA'), texto(6, 25, 180, modal.rntrc),
      rotulo(196, 17, 'DATA PREVISTA DE ENTREGA'), texto(196, 25, 100, modal.previsaoEntrega),
      texto(304, 26, 432, 'ESTE CONHECIMENTO DE TRANSPORTE ATENDE À LEGISLAÇÃO DE TRANSPORTE RODOVIÁRIO EM VIGOR',
        { altura: 8, alinhamento: 'center' }),
    ],
  });
}

const ALTURA_RECIBO_AEREO = 116;
const TEXTO_RECIBO_AEREO = 'O Transporte coberto por este conhecimento se rege pelo código Brasileiro de Aeronáutica (Lei 7.565 de ' +
  '19/12/1986), especificamente pelas regras relativas a responsabilidade Civil prevista nos artigos 193, 241, 244, 262 e 264, ' +
  'de cujo teor o Expedidor / Remetente declara concordar e ter plena ciência. O Expedidor / Remetente aceita como corretas ' +
  'todas as especificações impressas, manuscritas, datilografadas ou carimbadas neste conhecimento, certificando que os artigos ' +
  'perigosos descritos pela regulamentação da I.C.A.O. foram devidamente informados e acondicionados para transporte Aéreo.';

// rlb_01_Recibo_Aereo: no lugar do recibo comum, com a linha tracejada da divisão embaixo.
function bandaReciboAereo(): No[] {
  const campos = (x: number) => [texto(x, 62, 30, 'NOME'), texto(x, 94, 30, 'RG')];
  return [
    banda(ALTURA_RECIBO_AEREO, {
      bordas: null,
      vetores: [
        horizontal(0), vertical(0, 0, 112), vertical(742, 0, 112),
        horizontal(15), horizontal(50), horizontal(61), horizontal(112), vertical(367, 61, 112),
      ],
      elementos: [
        texto(6, 2, 730, DECLARACAO_RECIBO, { alinhamento: 'center' }),
        texto(2, 19, 736, TEXTO_RECIBO_AEREO, { altura: 8, quebra: true }),
        rotulo(121, 52, 'EXPEDIDOR / REMETENTE'), rotulo(508, 52, 'DESTINATÁRIO / RECEBEDOR'),
        ...campos(6), ...campos(374),
        texto(206, 62, 80, 'DATA / HORA'), texto(206, 94, 80, 'ASSINATURA'),
        texto(574, 62, 80, 'DATA / HORA'), texto(574, 94, 80, 'ASSINATURA'),
      ],
    }),
    banda(ALTURA_DIVISAO, { bordas: null, vetores: [horizontal(8, 0, 741, true)] }),
  ];
}

// rlb_03_DadosDACTe_OS, que o ACBr liga no Simplificado: UF de início e fim, percurso e o tomador.
function bandaDadosSimplificado(d: DadosDACTE57): No {
  const s = d.simplificado!;
  const t = d.tomador;
  return banda(69, {
    vetores: [horizontal(28), vertical(235, 0, 29), vertical(500, 0, 29)],
    elementos: [
      rotulo(4, 3, 'INÍCIO DA PRESTAÇÃO'), texto(3, 11, 228, s.origem),
      rotulo(240, 3, 'PERCURSO DO VEÍCULO'), texto(238, 11, 260, s.percurso),
      rotulo(504, 3, 'TÉRMINO DA PRESTAÇÃO'), texto(504, 11, 233, s.destino),
      rotulo(4, 32, 'TOMADOR DO SERVIÇO'), texto(89, 31, 280, t.nome),
      rotulo(374, 32, 'MUNICÍPIO'), texto(416, 31, 233, t.municipio),
      rotulo(653, 32, 'CEP'), texto(673, 31, 64, t.cep),
      rotulo(4, 43, 'ENDEREÇO'), texto(48, 40, 445, t.endereco),
      rotulo(500, 43, 'PAÍS'), texto(520, 40, 214, t.pais),
      rotulo(3, 55, 'CNPJ/CPF'), texto(40, 52, 130, t.documento),
      rotulo(178, 55, 'INSCRIÇÃO ESTADUAL'), texto(260, 52, 111, t.ie),
      rotulo(378, 55, 'FONE'), texto(402, 52, 85, t.fone),
    ],
  });
}

// rlb_06_ProdutosPerigosos: memos a partir de y 30, com 52 px no mínimo (altura do .dfm).
function bandaPerigosos(perigosos: DadosDACTE57['perigosos']): No {
  const altura = 30 + Math.max(perigosos.length * LINHA, 52) + 1;
  const coluna = (campo: keyof DadosDACTE57['perigosos'][number]) => perigosos.map((p) => p[campo]);
  return banda(altura, {
    vetores: [horizontal(16), horizontal(30), ...[80, 300, 500, 620].map((x) => vertical(x, 16, 30))],
    elementos: [
      texto(6, 3, 732, 'INFORMAÇÕES SOBRE OS PRODUTOS PERIGOSOS', { alinhamento: 'center' }),
      rotulo(10, 19, 'NRO. ONU'), rotulo(83, 19, 'NOME APROPRIADO'), rotulo(310, 19, 'CLASSE/SUBCLASSE E RISCO SUBSIDIÁRIO'),
      rotulo(510, 19, 'GRUPO DE EMBALAGEM'), rotulo(625, 19, 'QTDE TOTAL PRODUTO'),
      ...memo(0, 31, 81, coluna('onu'), 'center'),
      ...memo(83, 31, 216, coluna('nome')),
      ...memo(303, 31, 196, coluna('classe')),
      ...memo(503, 31, 116, coluna('grupo')),
      ...memo(623, 31, 117, coluna('quantidade')),
    ],
  });
}

// rlb_06_VeiculosNovos: a altura cresce com a lista (CHASSI.Top + CHASSI.Height + 5).
function bandaVeiculosNovos(veiculos: DadosDACTE57['veiculosNovos']): No {
  const altura = 33 + veiculos.length * LINHA + 5;
  const coluna = (campo: keyof DadosDACTE57['veiculosNovos'][number]) => veiculos.map((v) => v[campo]);
  return banda(altura, {
    vetores: [horizontal(16), ...[123, 332, 500, 620].map((x) => vertical(x, 16, altura - 1))],
    elementos: [
      texto(6, 3, 732, 'INFORMAÇÕES SOBRE OS VEÍCULOS NOVOS TRANSPORTADOS', { alinhamento: 'center' }),
      rotulo(5, 19, 'CHASSI'), rotulo(128, 19, 'COR'), rotulo(337, 19, 'MARCA/MODELO'),
      rotulo(510, 19, 'VR. UNIT. DO VEÍCULO'), rotulo(625, 19, 'FRETE UNITARIO'),
      ...memo(5, 33, 116, coluna('chassi')),
      ...memo(128, 33, 201, coluna('cor')),
      ...memo(336, 33, 161, coluna('modelo')),
      ...memo(509, 33, 108, coluna('valorUnitario')),
      ...memo(625, 33, 112, coluna('frete')),
    ],
  });
}

// rlb_Cte_Anulado_Substituido: só a coluna do substituído (refCteAnu não existe no 4.00).
const bandaSubstituido = (s: NonNullable<DadosDACTE57['substituido']>): No => banda(81, {
  vetores: [horizontal(14), vertical(370, 14, 80)],
  elementos: [
    texto(6, 2, 732, 'CT-e  ANULADO / SUBSTITUÍDO', { alinhamento: 'center' }),
    rotulo(5, 17, s.titulo), texto(5, 27, 363, s.linha),
  ],
});

// rlb_Fluxo_Carga, só no aéreo. O memo das passagens tem uma linha no .dfm: aqui elas vão juntas, com " - ".
const bandaFluxo = (f: NonNullable<DadosDACTE57['fluxo']>): No => banda(44, {
  vetores: [horizontal(14), vertical(241, 15, 43), vertical(494, 15, 43)],
  elementos: [
    texto(6, 2, 732, 'PREVISÃO DO FLUXO DA CARGA', { alinhamento: 'center' }),
    rotulo(2, 17, 'SIGLA/CÓD. INT. DA FILIAL/PORTO/ESTAÇÃO/AEROPORTO DE ORIGEM'),
    rotulo(246, 17, 'SIGLA/CÓD. INT. DA FILIAL/PORTO/ESTAÇÃO/AEROPORTO DE PASSAGEM'),
    rotulo(496, 17, 'SIGLA/CÓD. INT. DA FILIAL/PORTO/ESTAÇÃO/AEROPORTO DE DESTINO'),
    texto(8, 26, 230, f.origem), texto(248, 26, 243, f.passagens.join(' - ')), texto(502, 26, 236, f.destino),
  ],
});

// rlb_12_ModAereo (97 px).
function bandaModalAereo(a: NonNullable<DadosDACTE57['modalAereo']>): No {
  return banda(97, {
    vetores: [
      horizontal(14), horizontal(38), horizontal(48, 0, 260), horizontal(70),
      vertical(260, 15, 71), vertical(540, 15, 39), vertical(596, 39, 95),
      vertical(68, 49, 71), vertical(90, 49, 71), vertical(154, 49, 71), vertical(34, 70, 96),
    ],
    elementos: [
      texto(8, 1, 730, 'INFORMAÇÕES ESPECÍFICAS DO MODAL AÉREO', { alinhamento: 'center' }),
      rotulo(6, 16, 'CARACTERISTICAS ADICIONAIS DO SERVIÇO'), texto(6, 25, 250, a.caracServico),
      rotulo(262, 16, 'CARACTERISTICAS ADICIONAIS DO TRANSPORTE'), texto(262, 25, 274, a.caracTransporte),
      rotulo(543, 16, 'NÚMERO OPERACIONAL'), texto(632, 16, 105, a.awb, { altura: 11, negrito: true }),
      texto(8, 40, 250, 'DADOS DA TARIFA', { altura: 7, alinhamento: 'center' }),
      rotulo(2, 50, 'TRECHO'), rotulo(72, 50, 'CL'), rotulo(95, 50, 'CÓDIGO'), rotulo(158, 50, 'VALOR'),
      texto(72, 58, 16, a.classe), texto(95, 58, 57, a.codigo),
      texto(158, 58, 95, a.valorTarifa, { negrito: true, alinhamento: 'right' }),
      rotulo(262, 40, 'CONTA CORRENTE'), texto(262, 49, 270, a.contaCorrente),
      rotulo(598, 40, 'NÚMERO DA MINUTA'), texto(672, 50, 65, a.minuta, { altura: 11, negrito: true }),
      rotulo(2, 72, 'RETIRA'), texto(2, 81, 26, a.retira, { alinhamento: 'center' }),
      rotulo(39, 72, 'DADOS RELATIVOS A RETIRADA DA CARGA'), texto(39, 80, 554, a.dadosRetira),
      rotulo(598, 72, 'LOJA OU AGENTE EMISSOR'), texto(598, 81, 140, a.lojaAgente),
    ],
  });
}

// rlb_13_ModAquaviario (92 px).
function bandaModalAquaviario(a: NonNullable<DadosDACTE57['modalAquaviario']>): No {
  return banda(92, {
    vetores: [
      horizontal(15), horizontal(39), horizontal(63),
      vertical(402, 16, 89), vertical(514, 40, 64), vertical(610, 40, 64), vertical(690, 40, 64),
    ],
    elementos: [
      texto(6, 2, 732, 'DADOS ESPECÍFICOS DO MODAL AQUAVIÁRIO', { alinhamento: 'center' }),
      rotulo(6, 17, 'PORTO DE EMBARQUE'), texto(6, 26, 392, a.portoEmbarque),
      rotulo(406, 17, 'PORTO DE DESTINO'), texto(406, 26, 330, a.portoDestino),
      rotulo(6, 41, 'IDENTIFICAÇÃO DO NAVIO / REBOCADOR'), texto(6, 50, 392, a.navio),
      rotulo(406, 41, 'VR DA B. DE CALC. AFRMM'), texto(406, 50, 104, a.baseAfrmm),
      rotulo(518, 41, 'VLR DO AFRMM'), texto(518, 50, 88, a.valorAfrmm),
      rotulo(614, 41, 'TIPO DE NAVEGAÇÃO'), texto(614, 50, 72, a.tipoNavegacao),
      rotulo(694, 41, 'DIREÇÃO'), texto(694, 50, 44, a.direcao),
      rotulo(6, 65, 'IDENTIFICAÇÃO DA(S) BALSA(S)'), texto(6, 74, 392, a.balsas),
      rotulo(406, 65, 'IDENTIFICAÇÃO DOS CONTEINERS'),
    ],
  });
}

/**
 * docDefinition do pdfmake, bandas na ordem do Top no .dfm. A 1ª página leva tudo e 10 registros de
 * documentos; cada continuação repete o cabeçalho (rlb_02 não tem PrintIt) e os documentos, 58 registros.
 */
export function documentoDACTE(dados: DadosDACTE57): No {
  const content: No[] = [];
  if (dados.recibo) content.push(...bandaRecibo(dados.recibo));
  if (dados.reciboAereo) content.push(...bandaReciboAereo());
  content.push({ ...cabecalho(dados), id: 'cabecalho' });
  content.push(dados.simplificado ? bandaDadosSimplificado(dados) : bandaDados(dados));
  if (dados.carga) content.push(bandaCarga(dados.carga));
  if (dados.complementados) content.push(bandaComplemento(dados.complementados));
  if (dados.perigosos.length) content.push(bandaPerigosos(dados.perigosos));
  content.push(bandaValores(dados.valores));
  const [primeira, ...continuacoes] = dados.documentos?.paginas ?? [];
  if (dados.documentos && primeira) content.push(bandaDocumentos(dados.documentos.titulos, primeira));
  if (dados.substituido) content.push(bandaSubstituido(dados.substituido));
  if (dados.fluxo) content.push(bandaFluxo(dados.fluxo));
  content.push(bandaObservacoes(dados.observacao));
  if (dados.veiculosNovos.length) content.push(bandaVeiculosNovos(dados.veiculosNovos));
  if (dados.modal) content.push(bandaModal(dados.modal));
  if (dados.modalAereo) content.push(bandaModalAereo(dados.modalAereo));
  if (dados.modalAquaviario) content.push(bandaModalAquaviario(dados.modalAquaviario));
  content.push(bandaUsoExclusivo(dados.usoExclusivo));
  if (dados.sistema) content.push(bandaSistema(dados.sistema));
  for (const pagina of continuacoes) {
    content.push({ stack: [{ ...cabecalho(dados), id: 'cabecalho' }, bandaDocumentos(dados.documentos!.titulos, pagina)], pageBreak: 'before' });
  }

  const recibo = dados.recibo ? ALTURA_RECIBO : dados.reciboAereo ? ALTURA_RECIBO_AEREO : 0;
  const topoCabecalho = MARGEM_SUPERIOR + (recibo ? pt(recibo + ALTURA_DIVISAO) : 0);
  // FOLHA n/total só onde há cabeçalho: se a 1ª página transborda, a página do transbordo fica sem.
  // O pageBreakBefore não quebra nada; só anota em que página cada cabeçalho caiu (o rodapé é desenhado depois).
  const comCabecalho = new Set<number>([1]);
  const folha = rodapeFolha(topoCabecalho, MARGEM_SUPERIOR);
  return {
    ...documentoBase(dados.ide.numero, dados.ide.dataEmissao, content,
      (pagina: number, total: number, tamanho: { height: number }) => (comCabecalho.has(pagina) ? folha(pagina, total, tamanho) : null)),
    pageBreakBefore: (no: No) => {
      if (no.id === 'cabecalho') comCabecalho.add(no.startPosition.pageNumber);
      return false;
    },
  };
}

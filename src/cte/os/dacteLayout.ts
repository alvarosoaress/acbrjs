/**
 * Desenho do DACTE OS (retrato A4), porte do TfrmDACTeRLRetrato da ACBr
 * (Fortes Report). Só desenha: os dados chegam formatados de dacte.ts; as
 * primitivas vêm de comum/pdf.ts.
 */
import type { DadosDACTE } from './dacte.ts';
import {
  ENTRELINHA, HELVETICA, LARGURA_BANDA, MM, TIMES, banda, bloco, celula, codigoBarras, fonte, horizontal, larguras,
  layoutMoldura, linha, paraWinAnsi, pt, qrCode, rotulo, semLinhaInterna, texto, vertical, type Elemento, type No,
} from '../../comum/pdf.ts';

/* ------------------------------ bandas ------------------------------ */

// Margens da ACBr (TACBrDFeReport): 8 mm em cima e embaixo, 6 mm à esquerda.
const MARGEM_SUPERIOR = 8 * MM;
const MARGEM_ESQUERDA = 6 * MM;
const MARGEM_DIREITA = 595.28 - MARGEM_ESQUERDA - pt(LARGURA_BANDA);
const ALTURA_RECIBO = 72;
const ALTURA_DIVISAO = 12;

function bandaRecibo(recibo: NonNullable<DadosDACTE['recibo']>): No[] {
  const vetores = [horizontal(14), linha(1, 39, 202, 39), vertical(203, 14, 70), vertical(475, 14, 70), vertical(595, 14, 70), horizontal(70)];
  const elementos = [
    texto(6, 3, 732, recibo.declaracao, { altura: 8, alinhamento: 'center' }),
    texto(6, 16, 30, 'NOME'),
    texto(6, 44, 15, 'RG'),
    texto(207, 56, 262, 'ASSINATURA / CARIMBO', { altura: 8, alinhamento: 'center' }),
    texto(481, 19, 108, 'CHEGADA DATA/HORA', { altura: 7, alinhamento: 'center' }),
    texto(481, 27, 108, '__/__/__    __:__', { altura: 12, alinhamento: 'center', fonte: HELVETICA }),
    texto(481, 42, 108, 'SAÍDA DATA/HORA', { altura: 7, alinhamento: 'center' }),
    texto(481, 51, 108, '__/__/__    __:__', { altura: 12, alinhamento: 'center', fonte: HELVETICA }),
    texto(647, 19, null, recibo.modelo, { altura: 11, negrito: true }),
    texto(616, 37, 14, 'N.'),
    texto(636, 35, 100, recibo.numero, { altura: 13, negrito: true }),
    texto(600, 50, 30, 'SÉRIE:'),
    texto(636, 49, 50, recibo.serie, { altura: 11, negrito: true }),
  ];
  return [
    banda(ALTURA_RECIBO, { bordas: { esquerda: true, topo: true, direita: true, base: false }, vetores, elementos }),
    banda(ALTURA_DIVISAO, { bordas: null, vetores: [horizontal(8, 0, 741, true)] }),
  ];
}

// rliLogo: TRLImage com Center e Scaled na caixa [7,34,67,63].
function elementoLogo(logo: NonNullable<DadosDACTE['emitente']['logo']>): Elemento {
  const fator = Math.min(67 / logo.largura, 63 / logo.altura);
  const largura = logo.largura * fator;
  const altura = logo.altura * fator;
  return { x: 7 + (67 - largura) / 2, y: 34 + (63 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

function bandaCabecalho(dados: DadosDACTE): No {
  const { emitente, ide, protocolo } = dados;
  const temQr = Boolean(dados.qrCode);
  // Sem QR Code a ACBr estica o código de barras e as linhas até a borda.
  const larguraBarras = temQr ? 375 : 419;
  const larguraVariavel = temQr ? 298 : 419;

  const vetores = [
    vertical(258, 0, 120), vertical(616, 0, 32), horizontal(32, 258),
    vertical(309, 32, 57), vertical(350, 32, 57), vertical(451, 32, 57), vertical(508, 32, 57), vertical(616, 32, 57),
    horizontal(57, 258),
    ...codigoBarras(259, 62, larguraBarras, 26, ide.chaveNumerica),
    horizontal(92, 257, temQr ? 637 : 684),
    horizontal(120, 0, temQr ? 638 : LARGURA_BANDA),
    vertical(120, 120, 154), vertical(235, 120, 154),
    horizontal(154),
    // A ACBr tem uma vertical em x 176 que o CFOP (AutoSize) atravessa; aqui
    // ela sai e o texto quebra dentro da caixa até o protocolo.
    vertical(312, 154, 184),
  ];
  if (dados.qrCode) vetores.push(vertical(637, 57, 154), ...qrCode(639, 69, 98, 75, dados.qrCode));
  // RLBarcode1: a chave de contingência no lugar do texto de consulta.
  if (protocolo.barrasContingencia) vetores.push(...codigoBarras(240, 123, 392, 26, protocolo.barrasContingencia));

  const xDados = emitente.logo ? 79 : 7;
  const consulta = (y: number, t: string) =>
    protocolo.exibeConsulta ? texto(316, y, larguraVariavel, t, { altura: 9, negrito: true, alinhamento: 'center' }) : null;

  const elementos = [
    texto(7, 4, 246, emitente.nome, { altura: 11, negrito: true, alinhamento: 'center', quebra: true }),
    emitente.logo ? elementoLogo(emitente.logo) : null,
    texto(xDados, 27, emitente.logo ? 175 : 246, emitente.linhas, { altura: 8, quebra: true }),

    texto(258, 4, 357, 'DACTE OS', { altura: 12, negrito: true, alinhamento: 'center' }),
    texto(260, 18, 355, 'Documento Auxiliar do Conhecimento de Transporte Eletrônico para Outros Serviços',
      { altura: 8, negrito: true, alinhamento: 'center' }),
    texto(640, 5, 76, 'MODAL', { altura: 11, negrito: true, alinhamento: 'center' }),
    texto(627, 18, 104, ide.modal, { altura: 11, negrito: true, alinhamento: 'center' }),

    rotulo(266, 34, 'MODELO', { largura: 32, alinhamento: 'center' }),
    texto(267, 42, 30, ide.modelo, { altura: 11, negrito: true, alinhamento: 'center' }),
    rotulo(312, 34, 'SÉRIE', { largura: 36, alinhamento: 'center' }),
    texto(312, 42, 36, ide.serie, { altura: 11, negrito: true, alinhamento: 'center' }),
    rotulo(360, 34, 'NÚMERO', { largura: 83, alinhamento: 'center' }),
    texto(361, 41, 88, ide.numero, { altura: 13, negrito: true }),
    // O número da folha sai no rodapé: só ali o pdfmake sabe o total.
    rotulo(465, 34, 'FOLHA', { largura: 26, alinhamento: 'center' }),
    rotulo(510, 34, 'DATA E HORA DE EMISSÃO', { largura: 105 }),
    texto(510, 42, 106, ide.emissao, { altura: 11, negrito: true }),
    rotulo(618, 34, 'INSC. SUFRAMA DO DESTINATÁRIO', { largura: 122 }),
    texto(618, 42, 120, ide.suframa, { altura: 9 }),

    texto(264, 93, 100, 'Chave de acesso', { altura: 8, negrito: true }),
    texto(264, 105, 372, ide.chave, { altura: 11, negrito: true }),

    rotulo(4, 127, 'TIPO DO CT-E'),
    texto(4, 137, 113, ide.tipoCte),
    rotulo(125, 127, 'TIPO DO SERVIÇO'),
    texto(125, 137, 106, ide.tipoServico),
    consulta(122, 'Consulta de autenticidade no portal nacional do CT-e, no site da Sefaz'),
    consulta(134, 'Autorizadora, ou em http://www.cte.fazenda.gov.br/portal'),

    rotulo(4, 156, 'CÓDIGO FISCAL DE OPERAÇÕES E PRESTAÇÕES - NATUREZA DA OPERAÇÃO'),
    // Entrelinha menor para duas linhas caberem nos 20 px até a base.
    texto(4, 163, 306, ide.cfop, { quebra: true, entrelinha: 1.1 }),
    rotulo(334, 156, protocolo.descricao, { negrito: true }),
    texto(336, 166, 402, protocolo.texto, { altura: 11, negrito: true, alinhamento: 'center' }),
  ];
  return banda(184, { vetores, elementos });
}

function bandaTomador({ prestacao, tomador }: DadosDACTE): No {
  return banda(69, {
    vetores: [vertical(235, 0, 28), vertical(500, 0, 28), horizontal(28)],
    elementos: [
      rotulo(4, 3, 'INÍCIO DA PRESTAÇÃO'), texto(3, 11, 228, prestacao.origem),
      rotulo(240, 3, 'PERCURSO DO VEÍCULO'), texto(238, 11, 260, prestacao.percurso),
      rotulo(504, 3, 'TÉRMINO DA PRESTAÇÃO'), texto(504, 11, 233, prestacao.destino),

      rotulo(4, 32, 'TOMADOR DO SERVIÇO'), texto(89, 31, 280, tomador.nome),
      rotulo(374, 32, 'MUNICÍPIO'), texto(416, 31, 233, tomador.municipio),
      rotulo(653, 32, 'CEP'), texto(673, 31, 64, tomador.cep),

      rotulo(4, 43, 'ENDEREÇO'), texto(48, 40, 445, tomador.endereco),
      rotulo(500, 43, 'PAÍS'), texto(520, 40, 214, tomador.pais),

      rotulo(3, 55, 'CNPJ/CPF'), texto(40, 52, 130, tomador.documento),
      rotulo(178, 55, 'INSCRIÇÃO ESTADUAL'), texto(260, 52, 111, tomador.ie),
      rotulo(378, 55, 'FONE'), texto(402, 52, 85, tomador.fone),
    ],
  });
}

function bandaComplemento(complemento: NonNullable<DadosDACTE['complemento']>): No {
  return {
    table: {
      widths: larguras([372, 370]),
      heights: (i: number) => (i === 2 ? pt(52) : undefined),
      body: [
        [celula('CT-e COMPLEMENTADO', { altura: 9, alinhamento: 'center', colSpan: 2 }, [6, 3, 4, 1]), {}],
        [
          celula('CHAVE DO CT-E COMPLEMENTADO', { altura: 7 }, [5, 2, 3, 0]),
          celula('CHAVE DO CT-E COMPLEMENTADO', { altura: 7 }, [5, 2, 3, 0]),
        ],
        [celula(complemento.coluna1, {}, [5, 1, 3, 2]), celula(complemento.coluna2, {}, [5, 1, 3, 2])],
      ],
    },
    layout: semLinhaInterna([2]),
  };
}

function bandaPrestacaoServico(servico: DadosDACTE['servico']): No {
  const coluna = (t: string, altura: number, resto: No = {}) => ({ text: paraWinAnsi(t), fontSize: fonte(altura), font: TIMES, ...resto });
  return {
    table: {
      widths: larguras([742]),
      heights: (i: number) => (i === 1 ? pt(62) : undefined),
      body: [
        [celula('INFORMAÇÕES DA PRESTAÇÃO DO SERVIÇO', { altura: 9, alinhamento: 'center' }, [7, 1, 3, 1])],
        [{
          stack: [
            {
              columns: [coluna('QUANTIDADE', 7, { width: pt(79) }), coluna('DESCRIÇÃO DOS SERVIÇOS PRESTADOS', 7, { width: '*' })],
              margin: [pt(5), pt(2), 0, 0],
            },
            {
              columns: [
                coluna(servico.quantidade, 9, { width: pt(79) }),
                coluna(servico.descricao, 9, { width: '*', lineHeight: ENTRELINHA.Times }),
              ],
              margin: [pt(5), pt(3), pt(3), pt(3)],
            },
          ],
        }],
      ],
    },
    layout: layoutMoldura,
  };
}

function bandaValores(valores: DadosDACTE['valores']): No {
  // Até 12 componentes em 3 colunas, alternados como na ACBr (0,3,6,9...).
  const colunas: { nome: string; valor: string }[][] = [[], [], []];
  valores.componentes.slice(0, 12).forEach((c, i) => colunas[i % 3]!.push(c));
  const nomes = (i: number) => colunas[i]!.map((c) => c.nome);
  const vals = (i: number) => colunas[i]!.map((c) => c.valor);
  const valor = (x: number, y: number, largura: number, t: string) => texto(x, y, largura, t, { negrito: true, alinhamento: 'right' });

  const vetores = [
    horizontal(16), vertical(186, 16, 78), vertical(372, 16, 78), vertical(556, 16, 78),
    horizontal(47, 557), horizontal(78), horizontal(93),
    vertical(346, 93, 119), vertical(448, 93, 119), vertical(500, 93, 119), vertical(650, 93, 119),
    horizontal(119), vertical(152, 119, 144), vertical(302, 119, 144), vertical(449, 119, 144), vertical(587, 119, 144),
  ];
  const elementos = [
    texto(6, 3, 732, 'COMPONENTES DO VALOR DA PRESTAÇÃO DE SERVIÇO', { altura: 9, alinhamento: 'center' }),
    rotulo(5, 19, 'NOME'), rotulo(156, 19, 'VALOR'),
    rotulo(190, 19, 'NOME'), rotulo(342, 19, 'VALOR'),
    rotulo(377, 19, 'NOME'), rotulo(528, 19, 'VALOR'),
    texto(5, 28, 96, nomes(0)), texto(104, 28, 78, vals(0), { alinhamento: 'right' }),
    texto(190, 28, 96, nomes(1)), texto(290, 28, 78, vals(1), { alinhamento: 'right' }),
    texto(377, 28, 96, nomes(2)), texto(476, 28, 78, vals(2), { alinhamento: 'right' }),

    rotulo(560, 19, 'VALOR TOTAL DO SERVIÇO'),
    texto(570, 29, 164, valores.totalServico, { altura: 11, negrito: true, alinhamento: 'right' }),
    rotulo(560, 49, 'VALOR A RECEBER'),
    texto(570, 61, 164, valores.totalReceber, { altura: 11, negrito: true, alinhamento: 'right' }),

    texto(8, 79, 728, 'INFORMAÇÕES RELATIVAS AO IMPOSTO', { altura: 9, alinhamento: 'center' }),
    rotulo(3, 95, 'SITUAÇÃO TRIBUTÁRIA'), texto(3, 102, 340, valores.situacaoTributaria),
    rotulo(350, 95, 'BASE DE CÁLCULO'), valor(350, 102, 95, valores.baseCalculo),
    rotulo(454, 95, 'ALÍQ. ICMS'), valor(454, 102, 41, valores.aliquota),
    rotulo(504, 95, 'VALOR ICMS'), valor(504, 102, 79, valores.valorIcms),
    rotulo(654, 95, '% RED.BC.CALC.'), valor(654, 102, 57, valores.reducaoBase),

    rotulo(58, 121, 'VALOR DO PIS'), valor(36, 129, 95, valores.pis),
    rotulo(212, 121, 'VALOR COFINS'), valor(190, 129, 95, valores.cofins),
    rotulo(320, 121, 'VALOR DO IMPOSTO DE RENDA'), valor(339, 129, 95, valores.ir),
    rotulo(499, 121, 'VALOR DO INSS'), valor(477, 129, 95, valores.inss),
    rotulo(651, 121, 'VALOR DO CSLL'), valor(629, 129, 95, valores.csll),
  ];
  return banda(144, { vetores, elementos });
}

function bandaSubstituicao(sub: NonNullable<DadosDACTE['substituicao']>): No {
  const direita = sub.anulacao;
  return {
    table: {
      widths: larguras([370, 372]),
      heights: (i: number) => (i === 2 ? pt(50) : undefined),
      body: [
        [celula('CT-e  ANULADO / SUBSTITUÍDO', { altura: 9, alinhamento: 'center', colSpan: 2 }, [6, 2, 4, 1]), {}],
        [celula(sub.titulo, { altura: 7 }, [5, 2, 3, 0]), celula(direita?.titulo ?? '', { altura: 7 }, [3, 2, 3, 0])],
        [celula(sub.linha, {}, [5, 1, 3, 2]), celula(direita?.linha ?? '', {}, [3, 1, 3, 2])],
      ],
    },
    layout: semLinhaInterna([2]),
  };
}

// A tarja cinza é desenhada antes do texto, que fica legível por cima. No
// .dfm ela fica em y 8 e cruza o título; aqui desce para o corpo (y 26).
function bandaObservacoes(obs: DadosDACTE['observacao']): No {
  const corpo: No = {
    stack: [{
      text: paraWinAnsi(obs.linhas.join('\n')),
      font: TIMES,
      fontSize: fonte(8),
      lineHeight: ENTRELINHA.Times,
      preserveLeadingSpaces: true,
      margin: [pt(5), pt(1), pt(5), pt(4)],
    }],
  };
  if (obs.mensagem) {
    corpo.stack.unshift({
      columns: [{ width: '*', text: paraWinAnsi(obs.mensagem), font: TIMES, fontSize: fonte(24), bold: true, color: '#808080', alignment: 'center' }],
      relativePosition: { x: 0, y: pt(26) - pt(18) },
    });
  }
  return {
    table: {
      widths: larguras([742]),
      heights: (i: number) => (i === 1 ? pt(obs.mensagem ? 50 : 20) : undefined),
      body: [[celula('OBSERVAÇÕES', { altura: 9, alinhamento: 'center' }, [6, 4, 4, 1])], [corpo]],
    },
    layout: layoutMoldura,
  };
}

function bandaSeguro(seguros: DadosDACTE['seguros']): No {
  return {
    table: {
      widths: larguras([246, 246, 250]),
      heights: (i: number) => (i === 2 ? pt(17) : undefined),
      body: [
        [celula('SEGURO DA VIAGEM', { altura: 9, alinhamento: 'center', colSpan: 3 }, [6, 2, 4, 0]), {}, {}],
        [
          celula('RESPONSÁVEL', { altura: 7 }, [8, 2, 3, 0]),
          celula('NOME DA SEGURADORA', { altura: 7 }, [6, 2, 3, 0]),
          celula('NÚMERO DA APÓLICE', { altura: 7 }, [8, 2, 3, 0]),
        ],
        [
          celula(seguros.map((s) => s.responsavel), {}, [9, 0, 3, 2]),
          celula(seguros.map((s) => s.seguradora), {}, [6, 0, 3, 2]),
          celula(seguros.map((s) => s.apolice), {}, [9, 0, 3, 2]),
        ],
      ],
    },
    layout: semLinhaInterna([2]),
  };
}

// rlb_10_ModRodFracionado no arranjo do modelo 67 (modalRodoviarioMod67).
function bandaModal(modal: NonNullable<DadosDACTE['modal']>): No {
  return banda(44, {
    vetores: [horizontal(15), vertical(148, 15, 44), vertical(296, 15, 44), vertical(444, 15, 44), vertical(592, 15, 44)],
    elementos: [
      texto(6, 2, 732, 'DADOS ESPECÍFICOS DO MODAL RODOVIÁRIO', { altura: 9, alinhamento: 'center' }),
      rotulo(6, 17, 'TERMO AUTORIZAÇÃO DE FRETAMENTO'), texto(6, 25, 138, modal.taf),
      rotulo(154, 17, 'Nº DE REGISTRO ESTADUAL'), texto(154, 25, 138, modal.registroEstadual),
      rotulo(301, 17, 'PLACA DO VEÍCULO'), texto(301, 25, 138, modal.placa),
      rotulo(449, 17, 'RENAVAM DO VEÍCULO'), texto(449, 25, 138, modal.renavam),
      rotulo(597, 17, 'CNPJ/CPF'), texto(597, 26, 140, modal.documento, { altura: 8 }),
    ],
  });
}

function bandaUsoExclusivo(exclusivo: DadosDACTE['usoExclusivo']): No {
  return {
    table: {
      widths: larguras([500, 242]),
      heights: (i: number) => (i === 1 ? pt(52) : undefined),
      body: [
        [
          celula('USO EXCLUSIVO DO EMISSOR DO CT-E', { altura: 9, alinhamento: 'center' }, [3, 3, 3, 1]),
          celula('RESERVADO AO FISCO', { altura: 9, alinhamento: 'center' }, [3, 3, 3, 1]),
        ],
        [celula(exclusivo.emissor, {}, [5, 1, 3, 2]), celula(exclusivo.fisco, {}, [8, 1, 3, 2])],
      ],
    },
    layout: layoutMoldura,
  };
}

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoDACTE(dados: DadosDACTE): No {
  const content: No[] = [];
  if (dados.recibo) content.push(...bandaRecibo(dados.recibo));
  content.push(bandaCabecalho(dados), bandaTomador(dados));
  if (dados.complemento) content.push(bandaComplemento(dados.complemento));
  content.push(bandaPrestacaoServico(dados.servico), bandaValores(dados.valores));
  if (dados.substituicao) content.push(bandaSubstituicao(dados.substituicao));
  content.push(bandaObservacoes(dados.observacao), bandaSeguro(dados.seguros));
  if (dados.modal) content.push(bandaModal(dados.modal));
  content.push(bandaUsoExclusivo(dados.usoExclusivo));
  if (dados.sistema) content.push(banda(16, { bordas: null, elementos: [texto(352, 0, 387, dados.sistema, { alinhamento: 'right' })] }));

  // Topo da caixa FOLHA na 1ª página: as bandas acima têm altura fixa.
  const topoCabecalho = MARGEM_SUPERIOR + (dados.recibo ? pt(ALTURA_RECIBO + ALTURA_DIVISAO) : 0);

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM_ESQUERDA, MARGEM_SUPERIOR, MARGEM_DIREITA, MARGEM_SUPERIOR],
    info: {
      title: `DACTE - Conhecimento nº ${dados.ide.numero}`,
      keywords: `Número:${dados.ide.numero}; Data de emissão: ${dados.ide.dataEmissao}`,
    },
    defaultStyle: { font: TIMES, fontSize: fonte(9) },
    content,
    // "FOLHA n/total": só o rodapé conhece o total de páginas. O pdfmake
    // desloca o rodapé para a base da página; o y desconta isso.
    footer: (pagina: number, total: number, tamanho: { height: number }) => {
      if (pagina !== 1) return null;
      return {
        columns: [{ width: pt(38), text: `${pagina}/${total}`, font: TIMES, fontSize: fonte(11), bold: true, alignment: 'center' }],
        absolutePosition: { x: MARGEM_ESQUERDA + pt(459), y: topoCabecalho + pt(42) - (tamanho.height - MARGEM_SUPERIOR) },
      };
    },
  };
}

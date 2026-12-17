/**
 * Desenho do DACTE do CT-e modelo 57 (retrato A4), porte do TfrmDACTeRLRetrato do ACBr (Fortes).
 * Só desenha: os dados chegam formatados de dacte.ts; as bandas comuns com o OS vêm de dacteBase.ts.
 */
import type { DadosDACTE57 } from './dacte.ts';
import {
  ALTURA_DIVISAO, ALTURA_RECIBO, MARGEM_SUPERIOR, bandaCabecalho, bandaObservacoes, bandaRecibo, bandaSistema,
  bandaUsoExclusivo, bandaValores, documentoBase, rodapeFolha,
} from './dacteBase.ts';
import { banda, horizontal, pt, rotulo, texto, vertical, type No } from '../comum/pdf.ts';

const TITULO = { sigla: 'DACTE', descricao: 'Documento Auxiliar do Conhecimento de Transporte Eletrônico' };
// Linha dos memos do .dfm: 12 px por linha (rlDocOrig, rlmQtdUnidMedida). Uma linha por elemento,
// sem quebra: a altura de linha do pdfmake depende da fonte e não fecharia os 12 px.
const LINHA = 12;
const memo = (x: number, y: number, largura: number, linhas: string[], alinhamento: 'left' | 'right' = 'left') =>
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

/**
 * docDefinition do pdfmake, bandas na ordem do Top no .dfm. A 1ª página leva tudo e 10 registros de
 * documentos; cada continuação repete o cabeçalho (rlb_02 não tem PrintIt) e os documentos, 58 registros.
 */
export function documentoDACTE(dados: DadosDACTE57): No {
  const content: No[] = [];
  if (dados.recibo) content.push(...bandaRecibo(dados.recibo));
  content.push(cabecalho(dados), bandaDados(dados));
  if (dados.carga) content.push(bandaCarga(dados.carga));
  content.push(bandaValores(dados.valores));
  const [primeira, ...continuacoes] = dados.documentos?.paginas ?? [];
  if (dados.documentos && primeira) content.push(bandaDocumentos(dados.documentos.titulos, primeira));
  content.push(bandaObservacoes(dados.observacao));
  if (dados.modal) content.push(bandaModal(dados.modal));
  content.push(bandaUsoExclusivo(dados.usoExclusivo));
  if (dados.sistema) content.push(bandaSistema(dados.sistema));
  for (const pagina of continuacoes) {
    content.push({ stack: [cabecalho(dados), bandaDocumentos(dados.documentos!.titulos, pagina)], pageBreak: 'before' });
  }

  const topoCabecalho = MARGEM_SUPERIOR + (dados.recibo ? pt(ALTURA_RECIBO + ALTURA_DIVISAO) : 0);
  return documentoBase(dados.ide.numero, dados.ide.dataEmissao, content, rodapeFolha(topoCabecalho, MARGEM_SUPERIOR));
}

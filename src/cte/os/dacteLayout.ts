/**
 * Desenho do DACTE OS (retrato A4), porte do TfrmDACTeRLRetrato da ACBr
 * (Fortes Report). Só desenha: os dados chegam formatados de dacte.ts; as
 * primitivas vêm de comum/pdf.ts; as bandas comuns ao 57, de ../dacteBase.ts.
 */
import type { DadosDACTE } from './dacte.ts';
import {
  ALTURA_DIVISAO, ALTURA_RECIBO, MARGEM_SUPERIOR, bandaCabecalho, bandaComplemento, bandaObservacoes, bandaRecibo,
  bandaSistema, bandaUsoExclusivo, bandaValores, documentoBase, rodapeFolha,
} from '../dacteBase.ts';
import {
  ENTRELINHA, TIMES, banda, celula, fonte, horizontal, larguras, layoutMoldura, paraWinAnsi, pt, rotulo,
  semLinhaInterna, texto, vertical, type No,
} from '../../comum/pdf.ts';

/* ------------------------------ bandas ------------------------------ */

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

// No OS o canto de baixo do cabeçalho é o CFOP. A ACBr tem uma vertical em x 176 que o CFOP
// (AutoSize) atravessa; aqui ela sai e o texto quebra dentro da caixa até o protocolo.
const cfop = (dados: DadosDACTE) => ({
  elementos: [
    rotulo(4, 156, 'CÓDIGO FISCAL DE OPERAÇÕES E PRESTAÇÕES - NATUREZA DA OPERAÇÃO'),
    // Entrelinha menor para duas linhas caberem nos 20 px até a base.
    texto(4, 163, 306, dados.ide.cfop, { quebra: true, entrelinha: 1.1 }),
  ],
});

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoDACTE(dados: DadosDACTE): No {
  const content: No[] = [];
  if (dados.recibo) content.push(...bandaRecibo(dados.recibo));
  content.push(
    bandaCabecalho(dados, { sigla: 'DACTE OS', descricao: 'Documento Auxiliar do Conhecimento de Transporte Eletrônico para Outros Serviços' }, cfop(dados)),
    bandaTomador(dados),
  );
  if (dados.complemento) content.push(bandaComplemento(dados.complemento));
  content.push(bandaPrestacaoServico(dados.servico), bandaValores(dados.valores));
  if (dados.substituicao) content.push(bandaSubstituicao(dados.substituicao));
  content.push(bandaObservacoes(dados.observacao), bandaSeguro(dados.seguros));
  if (dados.modal) content.push(bandaModal(dados.modal));
  content.push(bandaUsoExclusivo(dados.usoExclusivo));
  if (dados.sistema) content.push(bandaSistema(dados.sistema));

  // Topo da caixa FOLHA na 1ª página: as bandas acima têm altura fixa.
  const topoCabecalho = MARGEM_SUPERIOR + (dados.recibo ? pt(ALTURA_RECIBO + ALTURA_DIVISAO) : 0);
  return documentoBase(dados.ide.numero, dados.ide.dataEmissao, content, rodapeFolha(topoCabecalho));
}

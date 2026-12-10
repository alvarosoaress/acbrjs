/**
 * - certificado: arquivo, senha ou validade;
 * - validacao: dados de entrada ou XML inválidos, antes de enviar;
 * - tempo: a SEFAZ não respondeu no prazo;
 * - conexao: rede, DNS ou TLS; a SEFAZ pode estar fora do ar;
 * - sefaz: a SEFAZ respondeu com erro HTTP ou resposta fora do formato.
 * Rejeição com cStat não é erro: volta no resultado de cada serviço.
 */
export type TipoErro = 'certificado' | 'validacao' | 'tempo' | 'conexao' | 'sefaz';

export class ErroDFe extends Error {
  readonly tipo: TipoErro;

  constructor(tipo: TipoErro, mensagem: string, opcoes?: ErrorOptions) {
    super(mensagem, opcoes);
    this.name = 'ErroDFe';
    this.tipo = tipo;
  }
}

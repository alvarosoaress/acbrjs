// Gera o XML do CT-e modelo 57 versão 4.00 sem assinatura, na ordem de ACBrCTe.XmlWriter.pas.
import type { CTe } from './model.ts';
import { grupo } from '../comum/xml.ts';
import { gerarChave, gerarCodigo } from '../comum/util.ts';
import { ErroDFe } from '../comum/erros.ts';
import { gerarAutXML, gerarInfRespTec } from './grupos.ts';
import { gerarInfCTeNorm } from './carga.ts';
import { gerarCabecalho, gerarInfCteComp } from './cabecalho.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';
const MODELO = 57;

/** Gera o XML sem assinatura. A chave, o Id e o cDV são sempre recalculados; cCT ausente ou 0 é sorteado. */
export function gerarCTe(cte: CTe): string {
  const { ide, emit } = cte;
  const cCT = ide.cCT || gerarCodigo(ide.nCT);
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJ ?? emit.CPF ?? '', modelo: MODELO,
    serie: ide.serie, numero: ide.nCT, tpEmis: ide.tpEmis, codigo: cCT,
  });
  let corpo = '';
  if (ide.tpCTe === '1') {
    const n = cte.infCteComp?.length ?? 0;
    if (n < 1 || n > 10) throw new ErroDFe('validacao', 'infCteComp deve ter de 1 a 10 chaves quando tpCTe é 1');
    corpo = gerarInfCteComp(cte.infCteComp!.map((c) => c.chCTe));
  } else {
    if (!cte.infCTeNorm) throw new ErroDFe('validacao', 'infCTeNorm é obrigatório quando tpCTe é 0 ou 3');
    corpo = gerarInfCTeNorm(cte.infCTeNorm, cte);
  }
  const infCte = grupo('infCte', [
    gerarCabecalho(cte, cCT, chave.slice(-1)),
    corpo,
    gerarAutXML(cte.autXML),
    gerarInfRespTec(cte.infRespTec),
  ], { versao: '4.00', Id: `CTe${chave}` });
  return `<CTe xmlns="${NS}">${infCte}</CTe>`;
}

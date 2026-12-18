import { ErroDFe } from '../comum/erros.ts';
import { gerarChave, gerarCodigo, ufDoCodigo } from '../comum/util.ts';
import { grupo } from '../comum/xml.ts';
import { gerarCabecalho } from './cabecalho.ts';
import { gerarCorpo } from './corpo.ts';
import { alfanum } from './grupos.ts';
import { gerarInfModal } from './modais.ts';
import type { MDFe } from './model.ts';

/** Chave de 44 dígitos (modelo 58) do emitente, da série e do número do objeto, com o código `cMDF`. */
export const gerarChaveMDFe = (m: MDFe, cMDF: number): string => gerarChave({
  cUF: m.ide.cUF,
  dhEmi: m.ide.dhEmi,
  cnpj: alfanum(m.emit.CNPJ || m.emit.CPF) ?? '',
  modelo: 58,
  serie: m.ide.serie,
  numero: m.ide.nMDF,
  tpEmis: m.ide.tpEmis,
  codigo: cMDF,
});

/** XML sem assinatura. Chave, `Id` e `cDV` são sempre recalculados; sem `cMDF`, o código é sorteado. */
export function gerarMDFe(m: MDFe): string {
  const modal = { rodo: '1', aereo: '2', aquav: '3', ferrov: '4' }[Object.keys(m.infModal)[0] as string];
  if (modal !== m.ide.modal) throw new ErroDFe('validacao', `ide.modal ${m.ide.modal} não bate com o infModal informado`);
  const cMDF = m.ide.cMDF || gerarCodigo(m.ide.nMDF);
  const chave = gerarChaveMDFe(m, cMDF);
  return grupo('MDFe', [
    grupo('infMDFe', [
      gerarCabecalho(m, cMDF, chave.slice(-1)),
      gerarInfModal(m.infModal, ufDoCodigo(m.ide.cUF)),
      gerarCorpo(m),
    ], { Id: `MDFe${chave}`, versao: '3.00' }),
  ], { xmlns: 'http://www.portalfiscal.inf.br/mdfe' });
}

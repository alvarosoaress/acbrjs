// ide e emit do MDF-e, na ordem de ACBrMDFe.XmlWriter.pas e do XSD.
import { dataHoraUF, ufDoCodigo } from '../comum/util.ts';
import { grupo, tag } from '../comum/xml.ts';
import { digitos, doc, limite, OB } from './grupos.ts';
import type { Emit, Ide, MDFe } from './model.ts';

export function gerarIde(ide: Ide, cMDF: number, cDV: string): string {
  limite('infMunCarrega', ide.infMunCarrega, 1, 50);
  limite('infPercurso', ide.infPercurso, 0, 25);
  const uf = ufDoCodigo(ide.cUF);
  return grupo('ide', [
    tag('cUF', ide.cUF, OB),
    tag('tpAmb', ide.tpAmb, OB),
    tag('tpEmit', ide.tpEmit, OB),
    tag('tpTransp', ide.tpTransp),
    tag('mod', '58', OB),
    tag('serie', ide.serie, OB),
    tag('nMDF', ide.nMDF, OB),
    tag('cMDF', String(cMDF).padStart(8, '0'), OB),
    tag('cDV', cDV, OB),
    tag('modal', ide.modal, OB),
    tag('dhEmi', dataHoraUF(ide.dhEmi, uf), OB),
    tag('tpEmis', ide.tpEmis, OB),
    tag('procEmi', ide.procEmi, OB),
    tag('verProc', ide.verProc, OB),
    tag('UFIni', ide.UFIni, OB),
    tag('UFFim', ide.UFFim, OB),
    ...ide.infMunCarrega.map((m) => grupo('infMunCarrega', [tag('cMunCarrega', m.cMunCarrega, OB), tag('xMunCarrega', m.xMunCarrega, OB)])),
    ...(ide.infPercurso ?? []).map((p) => grupo('infPercurso', [tag('UFPer', p, OB)])),
    tag('dhIniViagem', ide.dhIniViagem && dataHoraUF(ide.dhIniViagem, uf)),
    ide.indCanalVerde === '1' && tag('indCanalVerde', '1'),
    ide.indCarregaPosterior === '1' && tag('indCarregaPosterior', '1'),
  ]);
}

export function gerarEmit(e: Emit): string {
  const a = e.enderEmit;
  return grupo('emit', [
    doc(e),
    tag('IE', digitos(e.IE)),
    tag('xNome', e.xNome, OB),
    tag('xFant', e.xFant),
    grupo('enderEmit', [
      tag('xLgr', a.xLgr, OB),
      tag('nro', a.nro, OB),
      tag('xCpl', a.xCpl),
      tag('xBairro', a.xBairro, OB),
      tag('cMun', a.cMun, OB),
      tag('xMun', a.xMun, OB),
      tag('CEP', digitos(a.CEP)),
      tag('UF', a.UF, OB),
      tag('fone', a.fone),
      tag('email', a.email),
    ]),
  ]);
}

/** De `<ide>` a `</emit>`. */
export const gerarCabecalho = (m: MDFe, cMDF: number, cDV: string): string => gerarIde(m.ide, cMDF, cDV) + gerarEmit(m.emit);

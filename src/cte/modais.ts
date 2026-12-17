// infModal do CT-e modelo 57: o XML do modal dentro de `<infModal versaoModal="4.00">`. A parte 05 completa os outros modais.
import type { InfModal, Ide, Rodo } from './model.ts';
import { grupo, tag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';
import { alfanum, digitos, ie, OB } from './grupos.ts';

const CHAVE_DO_MODAL = { rodo: '01', aereo: '02', aquav: '03', ferrov: '04', duto: '05', multimodal: '06' } as const;

export const gerarRodo = (r: Rodo) => grupo('rodo', [
  tag('RNTRC', r.RNTRC.trim() === 'ISENTO' ? 'ISENTO' : digitos(r.RNTRC), OB),
  ...(r.occ ?? []).map((o) => grupo('occ', [
    tag('serie', o.serie), tag('nOcc', o.nOcc, OB), tag('dEmi', o.dEmi, OB),
    grupo('emiOcc', [
      tag('CNPJ', alfanum(o.emiOcc.CNPJ), OB), tag('cInt', o.emiOcc.cInt), ie(o.emiOcc.IE), tag('UF', o.emiOcc.UF, OB), tag('fone', digitos(o.emiOcc.fone)),
    ]),
  ])),
]);

export function gerarInfModal(m: InfModal, modal: Ide['modal']): string {
  const nome = Object.keys(m)[0] as keyof typeof CHAVE_DO_MODAL;
  if (CHAVE_DO_MODAL[nome] !== modal) throw new ErroDFe('validacao', `infModal ${nome} não confere com ide.modal ${modal}`);
  if (!('rodo' in m)) throw new ErroDFe('validacao', `modal ${modal} entra na parte 05`);
  return grupo('infModal', [gerarRodo(m.rodo)], { versaoModal: '4.00' });
}

// Alertas que não impedem o envio. As regras 226 a 897 são as de ACBrMDFe.ValidarRegrasdeNegocio, que o `Enviar` do ACBr
// não chama (só roda se o aplicativo pedir); aqui viram aviso. A 227 (comentada no ACBr) e a 252 (compara com a configuração) ficam fora.
import { chaveValida, cnpjValido, cpfValido, municipioValido } from '../comum/validadores.ts';
import { ufDoCodigo } from '../comum/util.ts';
import type { Documento, MDFe } from './model.ts';

// Códigos de 8 dígitos que `ValidarCodigoDFe` do ACBr recusa (o 0 e o 01234567 saem como 0 e 1234567).
const CODIGOS_INVALIDOS = [0, 1234567, 11111111, 12345678, 22222222, 23456789, 33333333, 34567890, 44444444, 45678901,
  55555555, 56789012, 66666666, 67890123, 77777777, 78901234, 88888888, 89012345, 90123456, 99999999];

/** Avisos sobre o MDF-e. Lista vazia: nada a avisar. A IE não é conferida. */
export function verificar(mdfe: MDFe): string[] {
  const avisos: string[] = [];
  const mun = (campo: string, v: string | undefined) => v && !municipioValido(v) && avisos.push(`${campo} inválido: ${v}`);
  const ch = (campo: string, v: string | undefined) => v && !chaveValida(v) && avisos.push(`${campo} inválida: ${v}`);
  const doc = (campo: string, d: Documento | undefined) => {
    if (d?.CNPJ && !cnpjValido(d.CNPJ)) avisos.push(`${campo}/CNPJ inválido: ${d.CNPJ}`);
    if (d?.CPF && !cpfValido(d.CPF)) avisos.push(`${campo}/CPF inválido: ${d.CPF}`);
  };
  const { ide, emit } = mdfe;
  const descarga = mdfe.infDoc.infMunDescarga;
  const primeiro = descarga[0];
  const uf = ufDoCodigo(ide.cUF);

  if (emit.enderEmit.cMun.slice(0, 2) !== String(ide.cUF)) avisos.push('226: Código da UF do Emitente diverge da UF autorizadora');
  if (emit.enderEmit.UF !== uf) avisos.push('247: Sigla da UF do Emitente difere da UF do Web Service');
  const prop = 'rodo' in mdfe.infModal ? mdfe.infModal.rodo.veicTracao.prop : undefined;
  const donoIgual = (prop?.CNPJ ?? prop?.CPF ?? '') === (emit.CNPJ ?? emit.CPF);
  if (ide.tpTransp && ide.tpEmit === '2' && ide.modal === '1' && (!(prop?.CNPJ ?? prop?.CPF) || donoIgual)) {
    avisos.push('458: Tipo de transportador (tpTransp) não deve ser preenchido');
  }
  if (ide.tpEmit === '3' && primeiro?.infCTe?.length) avisos.push('540: Não deve ser informado CT-e para tipo de emitente CT-e globalizado');
  if (ide.tpEmit === '3' && (ide.UFIni !== ide.UFFim || ide.UFIni === 'EX' || ide.UFFim === 'EX')) {
    avisos.push('541: Tipo de emitente inválido para operações interestaduais ou com exterior');
  }
  if (ide.tpEmit === '1' && primeiro?.infNFe?.length) avisos.push('638: Não deve ser informada NF-e para tipo de emitente prestador de serviço de transporte');
  if (ide.tpEmit === '2' && primeiro?.infCTe?.length) avisos.push('639: Não deve ser informado CT-e para tipo de emitente transporte de carga própria');
  if (ide.dhEmi.getUTCFullYear() < 2012) avisos.push('666: Ano da chave de acesso é inferior a 2012');
  if (ide.cMDF && (ide.cMDF === ide.nMDF || CODIGOS_INVALIDOS.includes(ide.cMDF))) {
    avisos.push('897: Código numérico em formato inválido');
  }

  doc('emit', emit);
  mun('emit/enderEmit/cMun', emit.enderEmit.cMun);
  ide.infMunCarrega.forEach((c, i) => mun(`infMunCarrega[${i}]/cMunCarrega`, c.cMunCarrega));
  mdfe.autXML?.forEach((a, i) => doc(`autXML[${i}]`, a));
  doc('infRespTec', mdfe.infRespTec && { CNPJ: mdfe.infRespTec.CNPJ });
  doc('veicTracao/prop', prop);
  descarga.forEach((d, i) => {
    mun(`infMunDescarga[${i}]/cMunDescarga`, d.cMunDescarga);
    d.infCTe?.forEach((c, j) => ch(`infMunDescarga[${i}]/infCTe[${j}]/chCTe`, c.chCTe));
    d.infNFe?.forEach((n, j) => ch(`infMunDescarga[${i}]/infNFe[${j}]/chNFe`, n.chNFe));
  });
  return avisos;
}

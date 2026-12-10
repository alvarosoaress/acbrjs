// Dados compartilhados pelos testes da NFS-e.
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { Readable } from 'node:stream';
import { mock } from 'node:test';
import type { DPS } from '../../src/nfse/model.ts';

/**
 * Objeto equivalente a `DPS-referencia.xml`: a DPS de `PadraoNacional_01-nfse.xml` do ACBr,
 * levada para 1.01 e completada com os grupos do escopo. Produção restrita (leiaute NT 009).
 * Cada chamada devolve um objeto novo.
 */
export const referencia = (): DPS => ({
  tpAmb: '2',
  dhEmi: new Date('2022-09-23T10:20:17-04:00'),
  verAplic: 'POC_0.0.0',
  serie: 900,
  nDPS: 1559999999,
  dCompet: '2022-09-23',
  cLocEmi: '1400159',
  subst: { chSubstda: '14001529999999999999990000000000000000000000000017', cMotivo: '99', xMotivo: 'Correção do valor do serviço' },
  prest: {
    CNPJ: '99.999.999/9999-99', IM: '99999999999999', fone: '(95) 3333-4444', email: 'prestador@teste.com.br',
    regTrib: { opSimpNac: '1', regEspTrib: '0' },
  },
  toma: {
    CNPJ: '99999999999999', IM: '99999999999999', xNome: 'RAZÃO SOCIAL',
    end: { endNac: { cMun: '3503208', CEP: '05422-030' }, xLgr: 'Rua', nro: '2176', xCpl: 'COMPLEMENTO', xBairro: 'Centro' },
    fone: '1133334444', email: 'tomador@teste.com.br',
  },
  dest: {
    NIF: '123456789', xNome: 'DESTINATARIO NO EXTERIOR',
    end: {
      endExt: { cPais: 'US', cEndPost: '10001', xCidade: 'New York', xEstProvReg: 'NY' },
      xLgr: 'Fifth Avenue', nro: '100', xBairro: 'Manhattan',
    },
  },
  serv: {
    locPrest: { cLocPrestacao: '1400159' },
    cServ: { cTribNac: '010301', cTribMun: '001', cNBS: '115022000', cIntContrib: 'INT1', xDescServ: 'Descrição do Serviço\nSegunda linha' },
    infoCompl: { docRef: 'PEDIDO 123', xInfComp: 'Informações complementares' },
  },
  valores: {
    vServPrest: { vServ: 12.45 },
    vDescCondIncond: { vDescIncond: 0.45 },
    trib: {
      tribMun: { tribISSQN: '1', tpRetISSQN: '1', pAliq: 2 },
      tribFed: {
        piscofins: { CST: '01', vBCPisCofins: 12, pAliqPis: 0.65, pAliqCofins: 3, vPis: 0.078, vCofins: 0.36, tpRetPisCofins: '2' },
        vRetIRRF: 0.18,
      },
      totTrib: { pTotTrib: { pTotTribFed: 1, pTotTribEst: 1, pTotTribMun: 1 } },
    },
  },
  IBSCBS: {
    indFinal: '0', cIndOp: '100301', CST: '200', cClassTrib: '200001',
    gTribRegular: { CSTReg: '000', cClassTribReg: '000001' },
    gDif: { pDifUF: 10, pDifMun: 10, pDifCBS: 10 },
  },
});

/** A DPS mínima: prestador CNPJ, tomador CPF, serviço e ISSQN. */
export const minima = (tpAmb: '1' | '2'): DPS => ({
  tpAmb,
  dhEmi: new Date('2026-12-03T10:00:00-03:00'),
  verAplic: 'acbrjs',
  serie: 1,
  nDPS: 1,
  dCompet: '2026-12-03',
  cLocEmi: '3131901',
  prest: { CNPJ: '11222333000181', regTrib: { opSimpNac: '1', regEspTrib: '0' } },
  toma: { CPF: '123.456.789-09', xNome: 'TOMADOR' },
  serv: { locPrest: { cLocPrestacao: '3131901' }, cServ: { cTribNac: '010301', xDescServ: 'SERVICO' } },
  valores: { vServPrest: { vServ: 100 }, trib: { tribMun: { tribISSQN: '1', tpRetISSQN: '1' }, totTrib: {} } },
});

/**
 * Troca `https.request` por uma Sefin que responde `status` e `corpo` (objeto vira JSON).
 * Devolve os pedidos; desfaça com `restaurarSefaz` de `../nfe/apoio.ts`.
 */
export function simularSefin(status: number, corpo: unknown) {
  const pedidos: { url: string; method: string; corpo?: string }[] = [];
  mock.method(https, 'request', (url: string, opts: { method: string }, cb: (res: Readable) => void) =>
    Object.assign(new EventEmitter(), {
      end(c?: Buffer) {
        pedidos.push({ url, method: opts.method, corpo: c?.toString('utf8') });
        const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
        cb(Object.assign(Readable.from([Buffer.from(texto)]), { statusCode: status }));
      },
    }));
  syncBuiltinESMExports();
  return pedidos;
}

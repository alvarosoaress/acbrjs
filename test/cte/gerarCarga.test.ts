import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCTe } from '../../src/cte/gerar.ts';
import { gerarDocAnt, gerarInfDoc } from '../../src/cte/carga.ts';
import { validarCTe } from '../../src/cte/xsd.ts';
import type { CTe, InfDoc, DocAnt, UnidCarga, UnidTransp } from '../../src/cte/model.ts';
import { comAssinatura, infModalDe, ref, REF, referencia, validar } from './apoio.ts';

const norm = (c: CTe) => c.infCTeNorm!;
const mod = (f: (c: CTe) => void): CTe => { const c = referencia(); f(c); return c; };

test('CT-e completo igual ao XMLCompleto_CTe_400.xml', () => {
  assert.equal(gerarCTe(referencia()), REF);
});

test('completo passa no validarCTe', async () => {
  assert.deepEqual(await validarCTe(comAssinatura(gerarCTe(referencia()))), []);
});

const doc = (nome: string) => ref(`XMLGrupo${nome}_CTe_400`).match(/<infDoc>.*<\/infDoc>/)![0];
const carga = (xml: string) => xml.replace(/<infUnidTransp>.*<\/infUnidTransp>/, '');
const transp = (xml: string) => xml.replace(/<infUnidCarga>.*?<\/infUnidCarga>/, '');

test('infDoc e docAnt iguais aos XMLGrupo* do ACBr', () => {
  const casos: [string, (u: { infUnidCarga?: UnidCarga[]; infUnidTransp?: UnidTransp[] }) => InfDoc, UnidCarga, UnidTransp][] = [
    ['InfNFe', (u) => ({ infNFe: [{ chave: '42210117089484000190550110000091001371413248', PIN: '98754321', dPrev: '2024-02-29', ...u }] }),
      { tpUnidCarga: '4', idUnidCarga: 'CX1', lacUnidCarga: ['1'], qtdRat: 10 },
      { tpUnidTransp: '7', idUnidTransp: 'TP1', lacUnidTransp: ['1'], infUnidCarga: [{ tpUnidCarga: '4', idUnidCarga: 'T1', lacUnidCarga: ['1'], qtdRat: 10 }] }],
    ['infNF', (u) => ({ infNF: [{ nRoma: '1', nPed: '2', mod: '04', serie: '1', nDoc: '1', dEmi: '2024-01-31', vBC: 1000, vICMS: 100, vBCST: 1000, vST: 100, vProd: 1000, vNF: 1000, nCFOP: '5405', nPeso: 100, PIN: '123456', dPrev: '2024-01-31', ...u }] }),
      { tpUnidCarga: '1', idUnidCarga: 'C01', lacUnidCarga: ['1'], qtdRat: 100 },
      { tpUnidTransp: '1', idUnidTransp: '1', lacUnidTransp: ['1'], infUnidCarga: [{ tpUnidCarga: '1', idUnidCarga: 'C01', lacUnidCarga: ['1'], qtdRat: 100 }] }],
    ['InfOutros', (u) => ({ infOutros: [{ tpDoc: '00', descOutros: 'Teste', nDoc: '123', dEmi: '2024-01-31', vDocFisc: 1000, dPrev: '2024-01-31', ...u }] }),
      { tpUnidCarga: '3', idUnidCarga: 'CG', lacUnidCarga: ['1'], qtdRat: 10 },
      { tpUnidTransp: '2', idUnidTransp: 'CT', lacUnidTransp: ['1'], qtdRat: 11, infUnidCarga: [{ tpUnidCarga: '3', idUnidCarga: 'CG-1', lacUnidCarga: ['12'], qtdRat: 12 }] }],
  ];
  for (const [nome, monta, uc, ut] of casos) {
    assert.equal(gerarInfDoc(monta({ infUnidCarga: [uc] })), carga(doc(nome)), `${nome} carga`);
    assert.equal(gerarInfDoc(monta({ infUnidTransp: [ut] })), transp(doc(nome)), `${nome} transp`);
  }
  const pap = (xml: string) => xml.match(/<docAnt>.*<\/docAnt>/)![0].replace('<IE/>', '<IE>12345678901234</IE>');
  const emi = { CNPJ: '00000000000000', IE: '12345678901234', UF: 'SP', xNome: 'Nome do Expedidor' } as const;
  const ele: DocAnt[] = [{ ...emi, idDocAnt: [{ idDocAntEle: ['33190100127817000125650080000000581000384589'] }] }];
  const papel: DocAnt[] = [{ ...emi, idDocAnt: [{ idDocAntPap: [{ tpDoc: '07', serie: '1', nDoc: '123', dEmi: '2020-12-10' }] }] }];
  assert.equal(gerarDocAnt(ele), pap(ref('XMLGrupoIdDocAntEle_CTe_400')));
  assert.equal(gerarDocAnt(papel), pap(ref('XMLGrupoIdDocAntPap_CTe_400')));
});

test('infDoc de uma lista só', () => {
  assert.throws(() => gerarInfDoc({ infNFe: [{ chave: '1' }], infNF: [{} as never] }), /infDoc/);
  assert.throws(() => gerarInfDoc({ infNFe: [{ chave: '1'.repeat(44), infUnidCarga: [{ tpUnidCarga: '1', idUnidCarga: 'A' }], infUnidTransp: [{ tpUnidTransp: '1', idUnidTransp: 'B' }] }] }), /infUnidCarga/);
});

test('muitos documentos originários (Foco)', async () => {
  const xml = gerarCTe(mod((c) => {
    norm(c).infDoc = { infNFe: Array.from({ length: 70 }, (_, i) => ({ chave: '3'.repeat(35) + String(i).padStart(9, '0') })) };
  }));
  assert.equal(xml.match(/<infNFe>/g)!.length, 70);
  assert.match(xml, /<\/infCarga><infDoc>.*<\/infDoc><docAnt>.*<infModal/);
  assert.deepEqual(await validarCTe(comAssinatura(xml)), []);
});

test('docAnt: IE sem UF e idDocAnt com Pap e Ele', () => {
  assert.throws(() => gerarCTe(mod((c) => { norm(c).docAnt![0]!.UF = undefined; })), /IE e UF/);
  assert.throws(() => gerarCTe(mod((c) => {
    norm(c).docAnt![0]!.idDocAnt = [{ idDocAntEle: ['1'], idDocAntPap: [{ tpDoc: '07', serie: '1', nDoc: '1', dEmi: '2020-12-10' }] }];
  })), /idDocAnt/);
});

test('tpServ 3 e 4 não levam infDoc', () => {
  for (const tpServ of ['3', '4'] as const) {
    const xml = gerarCTe(mod((c) => { c.ide.tpServ = tpServ; }));
    assert.doesNotMatch(xml, /<infDoc>/);
  }
});

test('infCarga', async () => {
  assert.match(gerarCTe(mod((c) => { norm(c).infCarga.vCarga = 0; })), /<vCarga>0\.00<\/vCarga>/);
  const sem = gerarCTe(mod((c) => { norm(c).infCarga.vCarga = undefined; }));
  assert.doesNotMatch(sem, /<vCarga>/);
  assert.deepEqual(await validar(comAssinatura(sem), 'cte/cte_v4.00.xsd'), []);
  assert.match(gerarCTe(mod((c) => { norm(c).infCarga.infQ[0]!.qCarga = 1.5; })), /<qCarga>1\.5000<\/qCarga>/);
});

test('tpCTe 3: infCteSub, infGlobalizado e infServVinc', () => {
  const chave = '35240118760500000000570010000000011016595821';
  const xml = gerarCTe(mod((c) => {
    c.ide.tpCTe = '3';
    Object.assign(norm(c), {
      infCteSub: { chCte: chave, indAlteraToma: '1' },
      infGlobalizado: { xObs: 'Observacao do globalizado' },
      infServVinc: [chave],
    });
  }));
  assert.match(xml, new RegExp(`</cobr><infCteSub><chCte>${chave}</chCte><indAlteraToma>1</indAlteraToma></infCteSub><infGlobalizado><xObs>Observacao do globalizado</xObs></infGlobalizado><infServVinc><infCTeMultimodal><chCTeMultimodal>${chave}</chCTeMultimodal>`));
  assert.throws(() => gerarCTe(mod((c) => { c.ide.tpCTe = '3'; })), /chCte/);
  assert.doesNotMatch(gerarCTe(mod((c) => { norm(c).infCteSub = { chCte: chave }; })), /<infCteSub>/);
});

test('tpCTe 0 sem infCTeNorm', () => {
  assert.throws(() => gerarCTe(mod((c) => { c.infCTeNorm = undefined; })), /infCTeNorm é obrigatório/);
});

test('infModal diferente de ide.modal', () => {
  assert.throws(() => gerarCTe(mod((c) => { c.ide.modal = '02'; })), /modal/);
});

test('rodo igual ao XMLModalRodoviario', () => {
  const rodo = { RNTRC: '12345678', occ: [
    { serie: '001', nOcc: '1', dEmi: '2024-01-16', emiOcc: { CNPJ: '12345678000123', cInt: '501', IE: '1234567', UF: 'SP' as const, fone: '22334455' } },
    { serie: '002', nOcc: '2', dEmi: '2024-01-16', emiOcc: { CNPJ: '12345678000321', cInt: '502', IE: '7654321', UF: 'SP' as const, fone: '55443322' } },
  ] };
  const xml = gerarCTe(mod((c) => { norm(c).infModal = { rodo }; }));
  assert.equal(infModalDe(xml), infModalDe(ref('XMLModalRodoviario_CTe_400')));
  assert.match(gerarCTe(mod((c) => { norm(c).infModal = { rodo: { RNTRC: 'ISENTO' } }; })), /<RNTRC>ISENTO<\/RNTRC>/);
});

test('validarCTe valida o rodo à parte', async () => {
  const xml = comAssinatura(gerarCTe(mod((c) => { norm(c).infModal = { rodo: { RNTRC: '1234567' } }; })));
  assert.deepEqual(await validar(xml, 'cte/cte_v4.00.xsd'), []);
  const erros = await validarCTe(xml);
  assert.equal(erros.length, 1);
  assert.match(erros[0]!, /RNTRC/);
});

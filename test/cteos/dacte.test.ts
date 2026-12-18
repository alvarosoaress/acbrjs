import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { gerarDACTE, montarDados } from '../../src/cte/os/dacte.ts';
import { documentoDACTE } from '../../src/cte/os/dacteLayout.ts';
import { simbolosCode128 } from '../../src/comum/pdf.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { REF } from './apoio.ts';

test('DACTE: modelo formatado a partir do XML do ACBr', () => {
  const d = montarDados(REF);
  assert.equal(d.ide.chave, '3524 0118 7605 0000 0000 6700 1000 0000 0114 3477 8690');
  assert.equal(d.ide.numero, '000.000.001');
  assert.equal(d.ide.emissao, '26/01/2024 10:12:11');
  assert.equal(d.tomador.documento, '10.242.141/0001-74');
  assert.deepEqual(d.valores.componentes, [{ nome: 'Componente 1', valor: '30,00' }, { nome: 'Componente 2', valor: '70,00' }]);
  assert.equal(d.servico.quantidade, '5.000,0000');
  assert.equal(d.modal?.taf, '454545445454');
  // Homologação sem protocolo
  assert.equal(d.observacao.mensagem, 'CT-e NÃO ENVIADO, SEM VALOR FISCAL - HOMOLOGAÇÃO');
});

test('DACTE: tarja de cancelado só em produção', () => {
  const producao = REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>');
  const proc = `<cteOSProc versao="4.00">${producao}<protCTe><infProt><nProt>135240000000001</nProt><dhRecbto>2024-01-26T10:13:00-03:00</dhRecbto><cStat>101</cStat></infProt></protCTe></cteOSProc>`;
  const d = montarDados(proc);
  assert.equal(d.observacao.mensagem, 'CT-e CANCELADO');
  assert.equal(d.protocolo.descricao, 'PROTOCOLO DE HOMOLOGAÇÃO DE CANCELAMENTO');
  assert.equal(d.protocolo.texto, '135240000000001   26/01/2024 10:13:00');
});

test('DACTE: Code 128 C com checksum', () => {
  // 105 + 12·1 + 34·2 = 185; 185 mod 103 = 82
  assert.deepEqual(simbolosCode128('1234'), [105, 12, 34, 82, 106]);
});

test('DACTE: gera PDF e recusa XML que não é CT-e OS', async () => {
  const pdf = await gerarDACTE(REF);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.throws(() => montarDados(REF.replace('<mod>67</mod>', '<mod>57</mod>')), ErroDFe);
  assert.throws(() => montarDados('<CTeOS'), ErroDFe);
});

test('DACTE: contrato do OS — documentoDACTE igual ao snapshot gravado antes do dacteBase', () => {
  const { footer, ...doc } = documentoDACTE(montarDados(REF));
  assert.equal(typeof footer, 'function');
  // core.autocrlf pode gravar o snapshot com CRLF no checkout.
  const snapshot = readFileSync(new URL('./dacte.snapshot.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(JSON.stringify(doc) + '\n', snapshot);
});

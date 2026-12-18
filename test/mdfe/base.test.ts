import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { gerarChave } from '../../src/comum/util.ts';
import { validarInfModal, validarMDFe } from '../../src/mdfe/xsd.ts';
import { REF, comAssinatura, validar } from './apoio.ts';

test('referência passa no mdfe_v3.00.xsd', async () => {
  assert.deepEqual(await validar(comAssinatura(REF), 'mdfe/mdfe_v3.00.xsd'), []);
});

test('o rodo da referência passa no XSD do modal', async () => {
  assert.deepEqual(await validarInfModal(REF), []);
  assert.deepEqual(await validarMDFe(comAssinatura(REF)), []);
});

test('validarInfModal acusa o rodo inválido e o modal desconhecido', async () => {
  assert.notDeepEqual(await validarInfModal(REF.replace('<placa>ABC1234</placa>', '<placa>X</placa>')), []);
  assert.deepEqual(await validarInfModal('<infModal versaoModal="3.00"><xyz/></infModal>'), ['Modal desconhecido: xyz']);
});

test('chave da referência', () => {
  const id = REF.match(/Id="MDFe(\d{44})"/)![1]!;
  const chave = gerarChave({
    cUF: 35, dhEmi: new Date('2026-12-10T10:00:00-03:00'), cnpj: '11222333000181', modelo: 58, serie: 1, numero: 1,
    tpEmis: '1', codigo: 12345678,
  });
  assert.equal(chave, id);
  assert.equal(REF.match(/<cDV>(\d)<\/cDV>/)![1], id.slice(-1));
});

test('todo XSD copiado compila', async () => {
  const arquivos = readdirSync(new URL('../../schemas/mdfe/', import.meta.url));
  assert.equal(arquivos.length, 47);
  for (const arq of arquivos) {
    const erros = await validar('<x xmlns="http://www.portalfiscal.inf.br/mdfe"/>', `mdfe/${arq}`);
    assert.ok(erros.length > 0 && erros.every((e) => /No matching global declaration/.test(e)), `${arq}: ${erros.join('; ')}`);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarXSD } from '../../src/comum/xsd.ts';
import { url } from '../../src/nfse/servicos.ts';

test('url da Sefin, da ADN e da consulta pública por ambiente', () => {
  assert.equal(url('sefin', '1'), 'https://sefin.nfse.gov.br/sefinnacional');
  assert.equal(url('adn', '1'), 'https://adn.nfse.gov.br');
  assert.equal(url('consultaPublica', '1'), 'https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=');
  assert.equal(url('sefin', '2'), 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional');
  assert.equal(url('adn', '2'), 'https://adn.producaorestrita.nfse.gov.br');
  assert.equal(url('consultaPublica', '2'), 'https://www.producaorestrita.nfse.gov.br/ConsultaPublica/?tpc=1&chave=');
});

test('DPS_v1.01.xsd (produção) e DPS_v1.02.xsd (restrita) compilam', async () => {
  // DPS vazia: o erro tem de ser de conteúdo, não de schema que não compila.
  for (const [xsd, v] of [['nfse/DPS_v1.01.xsd', '1.01'], ['nfse/homologacao/DPS_v1.02.xsd', '1.02']] as [string, string][]) {
    const dps = `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="${v}"/>`;
    const erros = await validarXSD(dps, xsd);
    assert.equal(erros.length, 1, erros.join('\n'));
    assert.match(erros[0]!, /Missing child element\(s\)\. Expected is \( \{http:\/\/www\.sped\.fazenda\.gov\.br\/nfse\}infDPS \)/);
  }
});

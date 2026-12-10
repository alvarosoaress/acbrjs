import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { urlServico } from '../../src/comum/servicos.ts';
import { gerarChave } from '../../src/comum/util.ts';
import { lerTag } from '../../src/comum/xml.ts';
import { validarXSD } from '../../src/comum/xsd.ts';

const xml = readFileSync(new URL('NFe-Simples-CST00.XML', import.meta.url), 'utf8');

test('urlServico da NF-e: UF própria, Usar= e autorizadores sem UF', () => {
  assert.equal(urlServico('NFe', 'SP', '2', 'NfeStatusServico'), 'https://homologacao.nfe.fazenda.sp.gov.br/ws/nfestatusservico4.asmx');
  assert.equal(urlServico('NFe', 'MG', '2', 'NfeStatusServico'), 'https://hnfe.fazenda.mg.gov.br/nfe2/services/NFeStatusServico4');
  // AC não tem webservice próprio: Usar=NFe_SVRS_H
  assert.equal(urlServico('NFe', 'AC', '2', 'NfeStatusServico'), urlServico('NFe', 'SVRS', '2', 'NfeStatusServico'));
  assert.match(urlServico('NFe', 'SVRS', '2', 'NfeStatusServico'), /^https:\/\/nfe-homologacao\.svrs\.rs\.gov\.br\/.*4\.asmx$/);
  // A seção tem RecepcaoEvento_1.00 e _4.00; o padrão 4.00 não pode cair na 1.00.
  assert.equal(urlServico('NFe', 'AN', '2', 'RecepcaoEvento'), 'https://hom1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx');
  assert.equal(urlServico('NFe', 'AN', '2', 'NFeDistribuicaoDFe', '1.01'), 'https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx');
});

test('gerarChave reproduz o Id de um XML de NF-e do ACBr', () => {
  const n = (nome: string) => Number(lerTag(xml, nome));
  const chave = gerarChave({
    cUF: n('cUF'),
    dhEmi: new Date(lerTag(xml, 'dhEmi')!),
    cnpj: lerTag(xml, 'CNPJ')!,
    modelo: n('mod'),
    serie: n('serie'),
    numero: n('nNF'),
    tpEmis: lerTag(xml, 'tpEmis')!,
    codigo: n('cNF'),
  });
  assert.equal(`NFe${chave}`, xml.match(/Id="(NFe\d{44})"/)![1]);
});

test('o XSD da NF-e abre com todos os includes', async () => {
  // O XML de referência não é assinado: reprova, mas só por conteúdo.
  const erros = await validarXSD(xml, 'nfe/nfe_v4.00.xsd');
  assert.deepEqual(erros.filter((e) => /\.xsd|Schemas parser|failed to (load|compile)/i.test(e)), []);
  assert.ok(erros.some((e) => /Signature/.test(e)), erros.join('\n'));
});

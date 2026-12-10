import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerChave, urlServico } from '../../src/comum/servicos.ts';
import { envelope, extrairResultado } from '../../src/comum/soap.ts';
import { ErroDFe } from '../../src/comum/erros.ts';

test('urlServico do BP-e TM: a seção BPeTM_* redireciona para BPe_*', () => {
  assert.equal(urlServico('BPeTM', 'MG', '2', 'BPeRecepcaoTM', '1.00'), 'https://hbpe.fazenda.mg.gov.br/bpe/services/BPeRecepcaoTM');
  // BPeTM_MG_H só tem Usar=BPe_MG_H.
  assert.equal(urlServico('BPeTM', 'MG', '2', 'BPeStatusServico', '1.00'), urlServico('BPe', 'MG', '2', 'BPeStatusServico', '1.00'));
  assert.match(urlServico('BPeTM', 'MG', '2', 'BPeStatusServico', '1.00'), /^https:\/\/hbpe\.fazenda\.mg\.gov\.br\//);
  // MA cai em SVAN, que redireciona para SVRS, que tem BPeRecepcaoTM.
  assert.equal(urlServico('BPeTM', 'MA', '2', 'BPeRecepcaoTM', '1.00'), 'https://bpe-homologacao.svrs.rs.gov.br/ws/bpeRecepcaoTM/bpeRecepcaoTM.asmx');
});

test('lerChave do BP-e: URL do QR Code em MG', () => {
  assert.equal(lerChave('BPe', 'MG', '2', 'URL-QRCode'), 'https://portalbpe.fazenda.mg.gov.br/portalbpe/sistema/qrcode.xhtml');
});

test('autorizador sem BPeRecepcaoTM lança ErroDFe validacao', () => {
  // BPe_AN_H tem as chaves vazias e nenhum Usar=.
  assert.throws(
    () => urlServico('BPeTM', 'AN', '2', 'BPeRecepcaoTM', '1.00'),
    (e) => e instanceof ErroDFe && e.tipo === 'validacao',
  );
});

test('extrairResultado lê bpeResultTMMsg e o envelope usa bpeDadosMsg', () => {
  const resposta = '<soap:Envelope><soap:Body><bpeResultTMMsg xmlns="x"><retBPe><cStat>100</cStat></retBPe></bpeResultTMMsg></soap:Body></soap:Envelope>';
  assert.equal(extrairResultado(resposta, 'bpeRecepcaoTM'), '<retBPe><cStat>100</cStat></retBPe>');
  assert.match(envelope('bpe', 'BPeRecepcaoTM', 'X'), /<bpeDadosMsg xmlns="http:\/\/www\.portalfiscal\.inf\.br\/bpe\/wsdl\/BPeRecepcaoTM">X<\/bpeDadosMsg>/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerChave, urlServico } from '../../src/comum/servicos.ts';
import { ufDoCodigo, type UF } from '../../src/comum/util.ts';

const UFS: UF[] = Array.from({ length: 100 }, (_, i) => i).flatMap((c) => {
  try {
    return [ufDoCodigo(c)];
  } catch {
    return [];
  }
});

test('URLs do MDF-e', () => {
  const h = 'https://mdfe-homologacao.svrs.rs.gov.br/ws/mdfestatusservico/MDFeStatusServico.asmx';
  assert.equal(urlServico('MDFe', 'SP', '2', 'MDFeStatusServico', '3.00'), h);
  assert.equal(urlServico('MDFe', 'SVRS', '2', 'MDFeStatusServico', '3.00'), h);
  assert.equal(urlServico('MDFe', 'SP', '1', 'MDFeStatusServico', '3.00'), h.replace('mdfe-homologacao', 'mdfe'));
  assert.equal(UFS.length, 27);
  for (const uf of UFS) {
    for (const s of ['MDFeRecepcaoSinc', 'RecepcaoEvento', 'MDFeConsNaoEnc']) {
      assert.match(urlServico('MDFe', uf, '2', s, '3.00'), /^https:\/\/mdfe-homologacao\.svrs\.rs\.gov\.br\//, `${uf} ${s}`);
    }
  }
  assert.equal(lerChave('MDFe', 'MG', '2', 'URL-QRCode'), 'https://dfe-portal.svrs.rs.gov.br/mdfe/qrCode');
});

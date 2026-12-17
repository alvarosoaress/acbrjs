import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerCertificado } from '../../src/comum/certificado.ts';
import type { UF } from '../../src/comum/util.ts';
import { statusServico } from '../../src/cte/status.ts';

// Teste real em homologação: CTEOS_PFX=caminho CTEOS_PFX_SENHA=senha [CTEOS_UF=SP] npm test
// O certificado de testes só pode ser usado em homologação.
test('status do serviço em homologação responde 107', { skip: !process.env.CTEOS_PFX_SENHA }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTEOS_PFX!), process.env.CTEOS_PFX_SENHA!);
  const uf = (process.env.CTEOS_UF ?? 'SP') as UF;
  const s = await statusServico(uf, '2', cert);
  console.log(`${uf}: ${s.cStat} ${s.xMotivo}`);
  assert.equal(s.cStat, 107, s.xml);
});

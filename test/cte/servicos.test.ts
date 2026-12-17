import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlServico, type Autorizador } from '../../src/comum/servicos.ts';
import { ufDoCodigo, type UF } from '../../src/comum/util.ts';

const UFS: UF[] = Array.from({ length: 100 }, (_, i) => i).flatMap((c) => {
  try {
    return [ufDoCodigo(c)];
  } catch {
    return [];
  }
});

const url = (modelo: 'CTe' | 'CTeOS', a: Autorizador, amb: '1' | '2', s: string) => {
  try {
    return urlServico(modelo, a, amb, s);
  } catch (e) {
    return `erro: ${(e as Error).message}`;
  }
};

// Os serviços da família saem da seção CTe_*; a CTeOS_* só redireciona com Usar=, então nada muda.
test('urlServico: CTe e CTeOS dão a mesma URL para status, consulta e evento', () => {
  assert.equal(UFS.length, 27);
  for (const a of [...UFS, 'SVRS', 'SVC-RS', 'SVC-SP'] as Autorizador[]) {
    for (const amb of ['1', '2'] as const) {
      for (const s of ['CTeStatusServico', 'CTeConsultaProtocolo', 'RecepcaoEvento']) {
        assert.equal(url('CTe', a, amb, s), url('CTeOS', a, amb, s), `${a} ${amb} ${s}`);
      }
    }
  }
});

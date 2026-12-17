import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chaveValida, cnpjValido, cpfValido, municipioValido, verificar } from '../../src/cte/os/avisos.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarCTeOS } from '../../src/cte/os/gerar.ts';
import { referencia } from './apoio.ts';

test('validadores de CNPJ, CPF, município e chave', () => {
  assert.equal(cnpjValido('11222333000181'), true);
  assert.equal(cnpjValido('11222333000182'), false);
  assert.equal(cnpjValido('11111111111111'), false);
  assert.equal(cpfValido('11144477735'), true);
  assert.equal(cpfValido('11144477736'), false);
  assert.equal(municipioValido('3106200'), true); // Belo Horizonte
  assert.equal(municipioValido('3550308'), true); // São Paulo
  assert.equal(municipioValido('3106201'), false);
  assert.equal(municipioValido('3117836'), true); // exceção do ACBr
  assert.equal(chaveValida('31261111222333000181678887944031711588260530'), true);
  assert.equal(chaveValida('31261111222333000181678887944031711588260531'), false);
});

test('verificar aponta os dados fictícios do XML de referência', () => {
  const avisos = verificar(referencia());
  // Os CNPJs de teste do ACBr não têm dígito válido; os municípios e a chave do BP-e são reais.
  assert.ok(avisos.includes('emit/CNPJ inválido: 18760500000000'));
  assert.ok(avisos.includes('autXML[0]/CNPJ inválido: 11111112222222'));
  assert.ok(!avisos.some((a) => a.includes('cMun')), avisos.join('\n'));
});

test('erros vêm com tipo', () => {
  const cte = referencia();
  cte.emit.xNome = '';
  assert.throws(() => gerarCTeOS(cte), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cidadao } from '../src/dominio/cidadao.js';
import { Cpf } from '../src/dominio/cpf.js';
import { ErroValidacao } from '../src/dominio/erro-validacao.js';

test('normaliza o CPF e mantém zeros à esquerda', () => {
  const cpf = new Cpf('012.345.678-90');
  assert.equal(cpf.numero, '01234567890');
  assert.equal(Cpf.formatar(cpf.numero), '012.345.678-90');
});

test('aplica a máscara conforme os dígitos do CPF são digitados', () => {
  assert.equal(Cpf.formatar(''), '');
  assert.equal(Cpf.formatar('012'), '012');
  assert.equal(Cpf.formatar('0123'), '012.3');
  assert.equal(Cpf.formatar('0123456'), '012.345.6');
  assert.equal(Cpf.formatar('0123456789'), '012.345.678-9');
});

test('rejeita pontuação fora de posição mesmo com os 11 dígitos corretos', () => {
  assert.throws(() => new Cpf('0123.45.678-90'), ErroValidacao);
});

test('rejeita sequências repetidas e erro em qualquer verificador', () => {
  for (const cpf of ['00000000000', '11111111111', '52998224715', '52998224724']) {
    assert.throws(() => new Cpf(cpf), ErroValidacao);
  }
});

test('rejeita campo ausente, tipo incorreto, letras e comprimento inválido', () => {
  for (const cpf of [null, undefined, 52998224725, '', 'A52998224725', '123', '052998224725']) {
    assert.throws(() => new Cpf(cpf), ErroValidacao);
  }
});

test('preserva acentos, hífen e apóstrofo e remove espaços excedentes', () => {
  const cidadao = new Cidadao("  Ana-Cláudia   D'Ávila ", '52998224725');
  assert.equal(cidadao.nome, "Ana-Cláudia D'Ávila");
});

test('exige nome e sobrenome e limita o tamanho', () => {
  for (const nome of [null, [], '', '  ', 'João', 'Ana 1', 'Ana -', 'Ana ' + 'a'.repeat(147)]) {
    assert.throws(() => new Cidadao(nome, '52998224725'), ErroValidacao);
  }
});
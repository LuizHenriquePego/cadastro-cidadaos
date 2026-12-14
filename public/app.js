import { configurarCadastro } from './campos.js';
import { Formulario } from './formulario.js';

const cadastro = document.querySelector('#cadastro');
const consulta = document.querySelector('#consulta');
const opcoes = document.querySelectorAll('.opcoes button');

configurarCadastro(cadastro);
new Formulario(cadastro, '/api/cidadaos');
new Formulario(consulta, '/api/consulta');

document.querySelector('#abrir-ajuda').addEventListener('click', () => {
  document.querySelector('dialog').showModal();
});

for (const botao of opcoes) {
  botao.addEventListener('click', () => {
    for (const opcao of opcoes) {
      const ativa = opcao === botao;
      opcao.setAttribute('aria-pressed', String(ativa));
      document.getElementById(opcao.getAttribute('aria-controls')).hidden = !ativa;
    }
  });
}
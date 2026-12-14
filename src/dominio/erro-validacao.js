export class ErroValidacao extends Error {
  constructor(campo, mensagem) {
    super(mensagem);
    this.campo = campo;
  }
}
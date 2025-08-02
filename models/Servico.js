// 1. Importar o mongoose, que nos ajuda a definir a estrutura dos dados
const mongoose = require('mongoose');

// 2. Criar o "Schema" - é o esqueleto, a estrutura do nosso dado
const servicoSchema = new mongoose.Schema({
  nome: String,
  preco: Number,
  duracaoMinutos: Number,
  ativo: { 
    type: Boolean, 
    default: true // 'default' significa que se nada for dito, um serviço novo será 'ativo'
  }
});

// 3. Criar o "Modelo" a partir do esqueleto
// O modelo é a nossa ferramenta para criar, ler, atualizar e apagar serviços na base de dados.
// O mongoose vai criar uma coleção chamada "servicos" (em minúsculas e no plural)
const Servico = mongoose.model('Servico', servicoSchema);

// 4. Exportar o Modelo
// Isto permite que outros ficheiros no nosso projeto (como o index.js) possam usar este modelo.
module.exports = Servico;
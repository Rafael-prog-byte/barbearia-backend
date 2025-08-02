const mongoose = require('mongoose');

const agendamentoSchema = new mongoose.Schema({
  barbeiroId: { 
    type: mongoose.Schema.Types.ObjectId, // Um ID que se refere a um documento...
    ref: 'Barbeiro',                      // ...na coleção 'Barbeiro'.
    required: true 
  },
  cliente: {
    nome: { type: String, required: true },
    telefone: { type: String, required: true }
  },
  servicos: [{ 
    type: mongoose.Schema.Types.ObjectId, // Uma lista de IDs...
    ref: 'Servico'                        // ...da coleção 'Servico'.
  }],
  precoTotal: { type: Number, required: true },
  duracaoTotalMinutos: { type: Number, required: true },
  dataHoraInicio: { type: Date, required: true },
  dataHoraFim: { type: Date, required: true },
  status: { 
    type: String, 
    default: 'Confirmado' // Ex: Confirmado, Cancelado, Concluído
  }
});

const Agendamento = mongoose.model('Agendamento', agendamentoSchema);
module.exports = Agendamento;
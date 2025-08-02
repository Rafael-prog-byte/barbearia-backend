const mongoose = require('mongoose');

// Criar o Schema/esqueleto para o Barbeiro
const barbeiroSchema = new mongoose.Schema({
  nome: String,
  fotoUrl: String,
  horariosDeTrabalho: [ // Isto é uma lista (Array)
    {
      diaDaSemana: Number, // 1 para Segunda, 2 para Terça, etc.
      inicio: String,      // Ex: "09:00"
      fim: String          // Ex: "19:00"
    }
  ]
});

// Criar e exportar o Modelo
const Barbeiro = mongoose.model('Barbeiro', barbeiroSchema);

module.exports = Barbeiro;
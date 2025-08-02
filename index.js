// =================================
// 1. IMPORTAÇÕES E CONFIGURAÇÃO INICIAL
// =================================
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const twilio = require('twilio');

const Servico = require('./models/Servico.js');
const Barbeiro = require('./models/Barbeiro.js');
const Agendamento = require('./models/Agendamento.js');

const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// =================================
// 2. CONFIGURAÇÃO DO EXPRESS
// =================================
const app = express();
const port = 3000;
app.use(cors());
app.use(express.json());

// =================================
// 3. LIGAÇÃO À BASE DE DADOS
// =================================
const connectionString = process.env.DATABASE_URL;
mongoose.connect(connectionString)
  .then(() => console.log('Ligação à base de dados bem-sucedida!'))
  .catch((err) => console.error('Erro ao ligar à base de dados:', err));

// =================================
// 4. ROTAS DA API
// =================================

app.get('/servicos', async (req, res) => {
  try {
    const servicos = await Servico.find();
    res.json(servicos);
  } catch (err) {
    res.status(500).json({ message: 'Ocorreu um erro no servidor.' });
  }
});

app.get('/barbeiros', async (req, res) => {
  try {
    const barbeiros = await Barbeiro.find();
    res.json(barbeiros);
  } catch (err) {
    res.status(500).json({ message: 'Ocorreu um erro no servidor.' });
  }
});

app.get('/barbeiros/:barbeiroId/disponibilidade', async (req, res) => {
  const { barbeiroId } = req.params;
  const { data, duracao } = req.query;
  if (!data || !duracao) { return res.status(400).json({ message: "A data e a duração são obrigatórias." }); }
  try {
    const duracaoTotalMinutos = parseInt(duracao, 10);
    const diaSelecionado = new Date(data);
    const diaDaSemana = diaSelecionado.getUTCDay() === 0 ? 7 : diaSelecionado.getUTCDay();
    const barbeiro = await Barbeiro.findById(barbeiroId);
    if (!barbeiro) { return res.status(404).json({ message: "Barbeiro não encontrado." }); }
    const horarioTrabalho = barbeiro.horariosDeTrabalho.find(h => h.diaDaSemana === diaDaSemana);
    if (!horarioTrabalho) { return res.json([]); }
    const agendamentosDoDia = await Agendamento.find({
      barbeiroId: barbeiroId,
      dataHoraInicio: { $gte: `${data}T00:00:00.000Z`, $lte: `${data}T23:59:59.999Z` }
    });
    const pausaAlmocoInicio = new Date(`${data}T12:00:00.000Z`);
    const pausaAlmocoFim = new Date(`${data}T13:00:00.000Z`);
    agendamentosDoDia.push({ dataHoraInicio: pausaAlmocoInicio, dataHoraFim: pausaAlmocoFim });
    const slotsDisponiveis = [];
    const intervaloMinutos = 30;
    const [horaInicio, minutoInicio] = horarioTrabalho.inicio.split(':');
    let slotAtual = new Date(`${data}T00:00:00.000Z`);
    slotAtual.setUTCHours(parseInt(horaInicio), parseInt(minutoInicio));
    const [horaFim, minutoFim] = horarioTrabalho.fim.split(':');
    let horarioFimTrabalho = new Date(`${data}T00:00:00.000Z`);
    horarioFimTrabalho.setUTCHours(parseInt(horaFim), parseInt(minutoFim));
    while (slotAtual < horarioFimTrabalho) {
      const slotFim = new Date(slotAtual.getTime() + duracaoTotalMinutos * 60000);
      if (slotFim > horarioFimTrabalho) break;
      const temColisao = agendamentosDoDia.some(ag => (slotAtual < ag.dataHoraFim && slotFim > ag.dataHoraInicio));
      if (!temColisao) {
        slotsDisponiveis.push(slotAtual.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }));
      }
      slotAtual.setMinutes(slotAtual.getMinutes() + intervaloMinutos);
    }
    res.json(slotsDisponiveis);
  } catch (err) {
    res.status(500).json({ message: 'Erro ao buscar disponibilidade.', error: err.message });
  }
});

app.post('/agendamentos', async (req, res) => {
  const { barbeiroId, cliente, servicos, dataHoraInicio } = req.body;
  try {
    // --- LÓGICA CORRIGIDA PARA O TELEFONE ---
    let telefoneFormatado = cliente.telefone.trim();
    if (!telefoneFormatado.startsWith('+')) {
      telefoneFormatado = `+351${parseInt(telefoneFormatado, 10)}`;
    }
    cliente.telefone = telefoneFormatado;
    // --- FIM DA LÓGICA DO TELEFONE ---

    const servicosInfo = await Servico.find({ '_id': { $in: servicos } });
    if (servicosInfo.length !== servicos.length) { return res.status(404).json({ message: "Um ou mais serviços não foram encontrados." }); }
    const duracaoTotalMinutos = servicosInfo.reduce((total, s) => total + s.duracaoMinutos, 0);
    const precoTotal = servicosInfo.reduce((total, s) => total + s.preco, 0);
    const inicio = new Date(dataHoraInicio);
    const fim = new Date(inicio.getTime() + duracaoTotalMinutos * 60000);
    const agendamentoConflitante = await Agendamento.findOne({ barbeiroId: barbeiroId, dataHoraInicio: { $lt: fim }, dataHoraFim: { $gt: inicio } });
    if (agendamentoConflitante) { return res.status(409).json({ message: "Conflito de horário." }); }
    const novoAgendamento = new Agendamento({ barbeiroId, cliente, servicos, precoTotal, duracaoTotalMinutos, dataHoraInicio: inicio, dataHoraFim: fim });
    await novoAgendamento.save();
    try {
      const dataFormatada = new Date(novoAgendamento.dataHoraInicio).toLocaleDateString('pt-PT');
      const horaFormatada = new Date(novoAgendamento.dataHoraInicio).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
      const mensagem = `Olá ${novoAgendamento.cliente.nome}! O seu agendamento na Barbearia foi confirmado para o dia ${dataFormatada} às ${horaFormatada}. Obrigado!`;
      const numeroDestino = `whatsapp:${novoAgendamento.cliente.telefone}`;
      await twilioClient.messages.create({ body: mensagem, from: process.env.TWILIO_WHATSAPP_NUMBER, to: numeroDestino });
      console.log("Mensagem de WhatsApp enviada para", numeroDestino);
    } catch (whatsappError) {
      console.error("ERRO AO ENVIAR WHATSAPP:", whatsappError.message);
    }
    res.status(201).json(novoAgendamento);
  } catch (err) {
    res.status(500).json({ message: "Erro ao criar agendamento.", error: err.message });
  }
});

app.delete('/agendamentos/:id', async (req, res) => {
    // ... (código existente)
});
app.get('/barbeiros/:barbeiroId/agenda', async (req, res) => {
    // ... (código existente)
});

// =================================
// 5. INICIAR O SERVIDOR
// =================================
app.listen(port, () => {
  console.log(`Servidor da barbearia a correr em http://localhost:${port}`);
});
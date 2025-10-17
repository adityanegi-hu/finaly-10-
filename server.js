// Simple Express server with MongoDB (Mongoose)
const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ems';
// For MongoDB Atlas, replace with your connection string:
// const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://username:password@cluster.mongodb.net/ems?retryWrites=true&w=majority';

app.use(cors());
app.use(express.json());

// Memory fallback if MongoDB is unavailable
let useMemory = false;
const mem = {
  users: [],
  participants: [],
  settings: null,
  events: []
};
const makeId = (p = 'id') => `${p}_${Date.now()}_${Math.random().toString(36).slice(2,9)}`;

// Mongoose models (kept here for simplicity)
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, default: 'user' },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const participantSchema = new mongoose.Schema({
  type: { type: String, enum: ['solo', 'team'], required: true },
  name: String,
  email: String,
  phone: String,
  teamName: String,
  members: [{ name: String, email: String, phone: String }],
  present: { type: Boolean, default: false },
  registeredAt: { type: Date, default: Date.now }
});
const Participant = mongoose.model('Participant', participantSchema);

const settingsSchema = new mongoose.Schema({
  eventName: { type: String, default: 'Tech Conference 2025' },
  eventDate: { type: String, default: new Date().toISOString().slice(0, 10) },
  minTeamSize: { type: Number, default: 2 },
  maxTeamSize: { type: Number, default: 5 }
});
const Setting = mongoose.model('Setting', settingsSchema);

// Events
const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  location: String,
  description: String,
  category: { type: String, default: 'General' },
  startDate: { type: Date, required: true },
  endDate: { type: Date },
  status: { type: String, enum: ['ongoing', 'upcoming', 'completed'], default: 'upcoming' },
  createdAt: { type: Date, default: Date.now }
});
const Event = mongoose.model('Event', eventSchema);

// API routes
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Settings
app.get('/api/settings', async (req, res) => {
  if (useMemory) {
    if (!mem.settings) mem.settings = { eventName: 'Tech Conference 2025', eventDate: new Date().toISOString().slice(0,10), minTeamSize: 2, maxTeamSize: 5 };
    return res.json(mem.settings);
  }
  const doc = await Setting.findOne();
  if (!doc) {
    const created = await Setting.create({});
    return res.json(created);
  }
  res.json(doc);
});

app.put('/api/settings', async (req, res) => {
  const update = req.body || {};
  if (useMemory) {
    mem.settings = { ...(mem.settings || {}), ...update };
    return res.json(mem.settings);
  }
  const doc = await Setting.findOneAndUpdate({}, update, { new: true, upsert: true });
  res.json(doc);
});

// Events CRUD
app.get('/api/events', async (req, res) => {
  const { status, sort = 'desc' } = req.query;
  if (useMemory) {
    let list = [...mem.events];
    if (status) list = list.filter(e => e.status === status);
    list.sort((a,b) => (sort === 'asc' ? 1 : -1) * (new Date(a.startDate) - new Date(b.startDate)));
    return res.json(list);
  }
  const query = {};
  if (status) query.status = status;
  const list = await Event.find(query).sort({ startDate: sort === 'asc' ? 1 : -1 });
  res.json(list);
});

app.post('/api/events', async (req, res) => {
  if (useMemory) {
    const created = { id: makeId('event'), createdAt: new Date(), ...req.body };
    mem.events.push(created);
    return res.status(201).json(created);
  }
  const created = await Event.create(req.body);
  res.status(201).json(created);
});

app.put('/api/events/:id', async (req, res) => {
  const { id } = req.params;
  if (useMemory) {
    const idx = mem.events.findIndex(e => (e.id || e._id?.toString()) === id);
    if (idx === -1) return res.status(404).end();
    mem.events[idx] = { ...mem.events[idx], ...req.body };
    return res.json(mem.events[idx]);
  }
  const updated = await Event.findByIdAndUpdate(id, req.body, { new: true });
  res.json(updated);
});

app.delete('/api/events/:id', async (req, res) => {
  const { id } = req.params;
  if (useMemory) {
    mem.events = mem.events.filter(e => (e.id || e._id?.toString()) !== id);
    return res.status(204).end();
  }
  await Event.findByIdAndDelete(id);
  res.status(204).end();
});

// Participants
app.get('/api/participants', async (req, res) => {
  if (useMemory) {
    const list = [...mem.participants].sort((a,b) => new Date(b.registeredAt) - new Date(a.registeredAt));
    return res.json(list);
  }
  const list = await Participant.find().sort({ registeredAt: -1 });
  res.json(list);
});

app.post('/api/participants', async (req, res) => {
  if (useMemory) {
    const created = { id: makeId('participant'), registeredAt: new Date(), present: false, ...req.body };
    mem.participants.push(created);
    return res.status(201).json(created);
  }
  const created = await Participant.create(req.body);
  res.status(201).json(created);
});

app.put('/api/participants/:id', async (req, res) => {
  const { id } = req.params;
  if (useMemory) {
    const idx = mem.participants.findIndex(p => (p.id || p._id?.toString()) === id);
    if (idx === -1) return res.status(404).end();
    mem.participants[idx] = { ...mem.participants[idx], ...req.body };
    return res.json(mem.participants[idx]);
  }
  const updated = await Participant.findByIdAndUpdate(id, req.body, { new: true });
  res.json(updated);
});

app.delete('/api/participants/:id', async (req, res) => {
  const { id } = req.params;
  if (useMemory) {
    mem.participants = mem.participants.filter(p => (p.id || p._id?.toString()) !== id);
    return res.status(204).end();
  }
  await Participant.findByIdAndDelete(id);
  res.status(204).end();
});

// Basic auth (demo) - NOT secure; kept simple per request
app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (useMemory) {
    const exists = mem.users.find(u => u.email === email);
    if (exists) return res.status(400).json({ error: 'User exists' });
    const user = { id: makeId('user'), name, email, password, role };
    mem.users.push(user);
    return res.status(201).json({ id: user.id, name, email, role });
  }
  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ error: 'User exists' });
  const user = await User.create({ name, email, password, role });
  res.status(201).json({ id: user._id, name: user.name, email: user.email, role: user.role });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (useMemory) {
    const user = mem.users.find(u => u.email === email && u.password === password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    return res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
  }
  const user = await User.findOne({ email, password });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
});

// Serve frontend
app.use('/', express.static(path.join(__dirname)));

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { dbName: 'ems' });
    console.log('MongoDB connected');
  } catch (err) {
    useMemory = true;
    console.warn('MongoDB not available, starting with in-memory storage. Data will reset on restart.');
  }
  app.listen(PORT, () => console.log(`Server running at   http://localhost:3000`));
}

start();



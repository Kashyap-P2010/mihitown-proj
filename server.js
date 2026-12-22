const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'scores.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function loadScores() {
    if (!fs.existsSync(DATA_FILE)) return [];
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

app.get('/api/leaderboard', (req, res) => {
  const scores = loadScores();
  const sorted = scores
    .sort((a, b) => (b.pages - a.pages) || (b.bites - a.bites))
    .slice(0, 10);
  res.json(sorted);
});

app.post('/api/bite', (req, res) => {
  const { name, bitesAdded = 1, pagesAdded = 0 } = req.body;

  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'Player name is required.' });
  }

  const cleanName = name.trim();
  const scores = loadScores();
  let player = scores.find(p => p.name.toLowerCase() === cleanName.toLowerCase());

  if (player) {
    player.bites += bitesAdded;
    player.pages += pagesAdded;
  } else {
    player = { name: cleanName, bites: bitesAdded, pages: pagesAdded };
    scores.push(player);
  }

  saveScores(scores);
  res.json(player);
});

app.listen(PORT, () => {
  console.log(`Chocolate Leaderboard running at http://localhost:${PORT}`);
});
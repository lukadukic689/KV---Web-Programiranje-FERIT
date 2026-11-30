const express = require('express');

const router = express.Router();

router.get('/kategorije', (req, res) => {
  res.json(req.app.locals.db.prepare('SELECT id, slug, naziv FROM kategorije ORDER BY redoslijed, id').all());
});

module.exports = router;

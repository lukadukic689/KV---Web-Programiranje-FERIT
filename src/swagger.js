const fs = require('node:fs');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');

/** Serves the OpenAPI spec at /api-docs.json and Swagger UI at /api-docs. */
function mount(app, specPath) {
  const spec = yaml.load(fs.readFileSync(specPath, 'utf8'));
  app.get('/api-docs.json', (req, res) => res.json(spec));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, {
    customSiteTitle: 'GigaGear API – Swagger',
    swaggerOptions: { persistAuthorization: true, withCredentials: true, docExpansion: 'none', tagsSorter: 'alpha' },
  }));
}

module.exports = { mount };
